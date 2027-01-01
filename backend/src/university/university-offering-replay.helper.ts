/**
 * Feature 89 FR-021.9: a stored answer passes the same live read. The guard has
 * admitted the repeating request; the record must still stand at a school where
 * the caller holds the duty, and is read as it is today.
 */
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { PrismaService } from '../prisma/prisma.service';
import { courseActorOf } from './university-course-actor';
import { notFound } from './university-course-writer.helper';
import { draftViews } from './university-offering-draft-read.helper';
import { mappingViews } from './university-offering-section-mapping-choices.helper';

/** The held schools, narrowed to the one the repeating request names. */
const actingActor = (request: RoleScopedRequest) => {
  const actor = courseActorOf(request);
  const body = request.body as { organization_id?: unknown } | undefined;
  const acting = body?.organization_id ?? request.params?.organizationId;
  return {
    ...actor,
    schools: actor.schools.filter((school) => !acting || school === acting),
  };
};

type Read = (
  prisma: PrismaService,
  request: RoleScopedRequest,
  id: string,
) => Promise<unknown>;

const replayOf =
  (read: Read): ReplayView =>
  async (prisma, _tenantId, cached, request) => {
    const body = cached as { data?: { id?: unknown }; id?: unknown } | null;
    const id = body?.data?.id ?? body?.id;
    if (typeof id !== 'string') throw notFound('Record');
    const data = await read(
      prisma,
      request as unknown as RoleScopedRequest,
      id,
    );
    return body?.data ? { ...body, data } : data;
  };

export const offeringDraftReplay = replayOf(async (prisma, request, id) => {
  const actor = actingActor(request);
  const row = await prisma.course_offering_drafts.findFirst({
    where: {
      id,
      tenant_id: actor.tenantId,
      organization_id: { in: [...actor.schools] },
    },
  });
  if (!row) throw notFound('Draft');
  const [view] = await draftViews(prisma, actor.tenantId, actor.userId, [row]);
  return view;
});

/** Works behind either guard: both leave the held schools on the request. */
export const mappingReplay = replayOf(async (prisma, request, id) => {
  const actor = actingActor(request);
  const row = await prisma.tertiary_offering_section_mappings.findFirst({
    where: {
      id,
      tenant_id: actor.tenantId,
      organization_id: { in: [...actor.schools] },
    },
  });
  if (!row) throw notFound('Mapping');
  const [view] = await mappingViews(
    prisma,
    actor.tenantId,
    row.organization_id,
    [row],
  );
  return view;
});
