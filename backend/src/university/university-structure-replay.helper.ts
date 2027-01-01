/**
 * Feature 88 FR-025: a stored answer is authority too. The guard has admitted
 * the repeating request again before this runs; here the record it names must
 * still belong to a school where the caller holds the duty now, and a draft is
 * read as it stands today, never as it was first answered.
 */
import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { courseActorOf } from './university-course-actor';
import {
  conflict,
  currentVersionScope,
  draftView,
  notFound,
  type CourseActor,
} from './university-course-writer.helper';

type Client = Parameters<ReplayView>[0];
type RequestView = (
  prisma: Client,
  tenantId: string | undefined,
  cached: unknown,
  request: Request,
) => Promise<unknown>;

const actorOf = (request: Request): CourseActor =>
  courseActorOf(request as unknown as RoleScopedRequest);

const idOf = (cached: unknown): string => {
  const id = (cached as { id?: unknown } | null)?.id;
  if (typeof id !== 'string') throw notFound('Record');
  return id;
};

/** The stored body is the response envelope; the record is its `data`. */
const replayOf =
  (view: RequestView): ReplayView =>
  async (prisma, tenantId, cached, context) => {
    if (!context) throw new ForbiddenException();
    const request = context.switchToHttp().getRequest<Request>();
    const body = cached as { success?: unknown; data?: unknown } | null;
    if (body && 'success' in body && 'data' in body)
      return {
        ...body,
        data: await view(prisma, tenantId, body.data, request),
      };
    return view(prisma, tenantId, cached, request);
  };

const inSchoolsOf = ({ tenantId, schools }: CourseActor) => ({
  tenant_id: tenantId,
  organization_id: { in: [...schools] },
});

export const facultyReplay = replayOf(async (prisma, _t, cached, request) => {
  const row = await prisma.faculties.findFirst({
    where: { id: idOf(cached), ...inSchoolsOf(actorOf(request)) },
    select: { id: true },
  });
  if (!row) throw notFound('Faculty');
  return cached;
});

async function departmentHeld(
  prisma: Client,
  actor: CourseActor,
  id: string,
): Promise<boolean> {
  const row = await prisma.academic_departments.findFirst({
    where: { id, tenant_id: actor.tenantId, faculties: inSchoolsOf(actor) },
    select: { id: true },
  });
  return row !== null;
}

export const departmentReplay = replayOf(
  async (prisma, _t, cached, request) => {
    if (!(await departmentHeld(prisma, actorOf(request), idOf(cached))))
      throw notFound('Department');
    return cached;
  },
);

export const courseDraftReplay = replayOf(
  async (prisma, _t, cached, request) => {
    const actor = actorOf(request);
    const row = await prisma.university_course_versions.findFirst({
      where: { id: idOf(cached), ...currentVersionScope(actor) },
    });
    if (row) return draftView(row, actor.userId);
    const intent = (request.body as { intent_id?: unknown } | undefined)
      ?.intent_id;
    const discarded =
      typeof intent === 'string' &&
      (await prisma.university_course_discards.findFirst({
        where: { intent_id: intent, ...inSchoolsOf(actor) },
        select: { intent_id: true },
      }));
    if (discarded)
      throw conflict(
        'COURSE_DRAFT_DISCARDED',
        'This draft was discarded. Start a new draft.',
      );
    throw notFound('Draft');
  },
);

export const retiredCourseReplay = replayOf(
  async (prisma, _t, cached, request) => {
    const actor = actorOf(request);
    const course = await prisma.university_courses.findFirst({
      where: { id: idOf(cached), tenant_id: actor.tenantId },
      select: { department_id: true },
    });
    if (!course || !(await departmentHeld(prisma, actor, course.department_id)))
      throw notFound('Course');
    return cached;
  },
);
