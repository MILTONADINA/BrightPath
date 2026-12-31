import type { Prisma } from '@prisma/client';
import {
  assertCodeFree,
  conflict,
  courseAudit,
  departmentSchool,
  draftView,
  notFound,
  notTheirOwnDraft,
  type CourseActor,
} from './university-course-writer.helper';

export async function publishDraft(
  tx: Prisma.TransactionClient,
  actor: CourseActor,
  draftId: string,
  expectedRevision: number,
) {
  const draft = await tx.university_course_versions.findFirst({
    where: {
      id: draftId,
      tenant_id: actor.tenantId,
      organization_id: { in: [...actor.schools] },
    },
  });
  if (!draft) throw notFound('Draft');
  if (draft.state === 'published') {
    if (draft.published_by === actor.userId)
      return draftView(draft, actor.userId);
    throw conflict('COURSE_DRAFT_NOT_OPEN', 'No open draft');
  }
  if (draft.editor_ids.includes(actor.userId)) throw notTheirOwnDraft();
  if (draft.revision !== expectedRevision)
    throw conflict('STALE_COURSE_DRAFT', 'The draft changed since read');
  await departmentSchool(tx, actor, draft.department_id);
  await assertCodeFree(
    tx,
    actor.tenantId,
    draft.organization_id,
    draft.code,
    draft.course_id,
  );
  const fields = {
    code: draft.code,
    name: draft.name,
    description: draft.description,
    credits: draft.credits,
    lecture_hours: draft.lecture_hours,
    lab_hours: draft.lab_hours,
    tutorial_hours: draft.tutorial_hours,
  };
  const course = await tx.university_courses.findFirst({
    where: { id: draft.course_id, tenant_id: actor.tenantId },
    select: { retired_at: true },
  });
  if (course?.retired_at)
    throw conflict('COURSE_RETIRED', 'A retired course takes no new version');
  if (course) {
    await tx.university_courses.update({
      where: { id: draft.course_id, tenant_id: actor.tenantId },
      data: { ...fields, updated_at: new Date() },
    });
  } else {
    await tx.university_courses.create({
      data: {
        ...fields,
        id: draft.course_id,
        tenant_id: actor.tenantId,
        department_id: draft.department_id,
      },
    });
  }
  const now = new Date();
  const row = await tx.university_course_versions.update({
    where: { id: draft.id, tenant_id: actor.tenantId },
    data: {
      state: 'published',
      published_by: actor.userId,
      published_at: now,
      updated_at: now,
    },
  });
  await courseAudit(
    tx,
    actor,
    'published',
    draft.organization_id,
    draft.course_id,
    { version: draft.version, code: draft.code },
  );
  return draftView(row, actor.userId);
}

/**
 * Retiring keeps the course row, its versions, sections and enrolments. An
 * unpublished draft of the course can never be published, so it is removed and
 * named in the audit row.
 */
export async function retireCourse(
  tx: Prisma.TransactionClient,
  actor: CourseActor,
  courseId: string,
) {
  const course = await tx.university_courses.findFirst({
    where: { id: courseId, tenant_id: actor.tenantId },
    select: { department_id: true, retired_at: true },
  });
  if (!course) throw notFound('Course');
  const organizationId = await departmentSchool(
    tx,
    actor,
    course.department_id,
  );
  const view = { id: courseId, state: 'retired' };
  if (course.retired_at) return view;
  const dropped = await tx.university_course_versions.deleteMany({
    where: { tenant_id: actor.tenantId, course_id: courseId, state: 'draft' },
  });
  const now = new Date();
  await tx.university_courses.update({
    where: { id: courseId, tenant_id: actor.tenantId },
    data: {
      retired_at: now,
      retired_by: actor.userId,
      is_active: false,
      updated_at: now,
    },
  });
  await courseAudit(tx, actor, 'retired', organizationId, courseId, {
    drafts_removed: dropped.count,
  });
  return view;
}
