import { ForbiddenException } from '@nestjs/common';
import type { Prisma, university_course_versions } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertCodeFree,
  assertDepartmentStill,
  conflict,
  courseAudit,
  departmentSchool,
  draftView,
  notFound,
  notTheirOwnDraft,
  type CourseActor,
} from './university-course-writer.helper';

const departmentScope = (tenant_id: string, organization_id: string) => ({
  tenant_id,
  faculties: { tenant_id, organization_id },
});

// Both discard and retirement release the code, never the create intent.
async function removeDraft(
  tx: Prisma.TransactionClient,
  draft: university_course_versions,
) {
  const { id, tenant_id, organization_id, intent_id, intent_digest } = draft;
  if (intent_id && intent_digest) {
    await tx.university_course_discards.create({
      data: {
        tenant_id,
        organization_id,
        intent_id,
        author_id: draft.editor_ids[0],
        intent_digest,
      },
    });
  }
  const removed = await tx.university_course_versions.deleteMany({
    where: {
      id,
      tenant_id,
      organization_id,
      state: 'draft',
      academic_departments: departmentScope(tenant_id, organization_id),
    },
  });
  if (removed.count !== 1)
    throw conflict('COURSE_DRAFT_NOT_OPEN', 'No open draft');
}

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
  await assertDepartmentStill(tx, actor, draft);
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
  const department = departmentScope(actor.tenantId, draft.organization_id);
  const scope = {
    id: draft.course_id,
    tenant_id: actor.tenantId,
    department_id: draft.department_id,
    academic_departments: department,
  };
  const course = await tx.university_courses.findFirst({
    where: scope,
    select: { retired_at: true },
  });
  if (course?.retired_at)
    throw conflict('COURSE_RETIRED', 'A retired course takes no new version');
  if (course) {
    await tx.university_courses.update({
      where: scope,
      data: { ...fields, updated_at: new Date() },
    });
  } else {
    if (draft.version !== 1) throw notFound('Course');
    await tx.university_courses.create({
      data: {
        ...fields,
        id: draft.course_id,
        tenants: { connect: { id: actor.tenantId } },
        academic_departments: {
          connect: { id: draft.department_id, ...department },
        },
      },
    });
  }
  const now = new Date();
  const row = await tx.university_course_versions.update({
    where: {
      id: draft.id,
      tenant_id: actor.tenantId,
      state: 'draft',
      organization_id: draft.organization_id,
      academic_departments: department,
    },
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
 * The author takes back the draft of a course that was never published. The
 * row is removed, so its code and department are free; the audit row keeps what
 * it said.
 */
export async function discardDraft(
  tx: Prisma.TransactionClient,
  actor: CourseActor,
  draftId: string,
) {
  const draft = await tx.university_course_versions.findFirst({
    where: {
      id: draftId,
      tenant_id: actor.tenantId,
      organization_id: { in: [...actor.schools] },
      state: 'draft',
    },
  });
  if (!draft) throw conflict('COURSE_DRAFT_NOT_OPEN', 'No open draft');
  if (draft.editor_ids[0] !== actor.userId)
    throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
  if (draft.version !== 1)
    throw conflict(
      'COURSE_DRAFT_NOT_NEW',
      'Only the draft of a new course is discarded',
    );
  await assertDepartmentStill(tx, actor, draft);
  await removeDraft(tx, draft);
  await courseAudit(
    tx,
    actor,
    'draft_discarded',
    draft.organization_id,
    draft.course_id,
    {
      code: draft.code,
      name: draft.name,
      department_id: draft.department_id,
    },
  );
  return { id: draft.id, state: 'discarded' };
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
  const open = await tx.university_course_versions.findFirst({
    where: { tenant_id: actor.tenantId, course_id: courseId, state: 'draft' },
  });
  if (open) {
    if (open.organization_id !== organizationId)
      throw conflict(
        'COURSE_FOREIGN_DRAFT',
        'An open draft from another school prevents retirement.',
      );
    await removeDraft(tx, open);
  }
  const now = new Date();
  await tx.university_courses.update({
    where: {
      id: courseId,
      tenant_id: actor.tenantId,
      department_id: course.department_id,
      academic_departments: departmentScope(actor.tenantId, organizationId),
    },
    data: {
      retired_at: now,
      retired_by: actor.userId,
      is_active: false,
      updated_at: now,
    },
  });
  await courseAudit(tx, actor, 'retired', organizationId, courseId, {
    drafts_removed: open ? 1 : 0,
  });
  return view;
}
