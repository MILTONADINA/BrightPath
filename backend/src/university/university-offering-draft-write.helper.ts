/** Feature 89 FR-021.6: the checks and the one write of an offering row. */
import type { course_offering_drafts, Prisma } from '@prisma/client';
import type { DraftCourseOfferingDto } from './dto/tertiary-offering-draft.dto';
import { conflict, notFound } from './university-course-writer.helper';
import type { OfferingActor } from './university-offering-act.helper';
import {
  coursesOfSchool,
  unlinkedOfferings,
} from './university-offering-draft-read.helper';
import { lockDepartmentSchool } from './university-structure-write.helper';

/** The school comes from the course's department; the request only narrows. */
export async function liveCourseSchool(
  tx: Prisma.TransactionClient,
  tenantId: string,
  org: string,
  courseId: string,
): Promise<void> {
  const course = await tx.university_courses.findFirst({
    where: { id: courseId, ...coursesOfSchool(tenantId, org) },
    select: { department_id: true },
  });
  if (!course) throw notFound('Course');
  const school = await lockDepartmentSchool(tx, tenantId, course.department_id);
  if (school !== org) throw notFound('Course');
}

export async function assertTargetOpen(
  tx: Prisma.TransactionClient,
  tenantId: string,
  org: string,
  target: string,
  term: Pick<DraftCourseOfferingDto, 'academic_year_id' | 'semester'>,
): Promise<void> {
  const row = await tx.course_offerings.findFirst({
    where: { id: target, ...unlinkedOfferings(tenantId, org) },
    select: { academic_year_id: true, semester: true },
  });
  if (!row) throw notFound('Offering');
  if (
    row.academic_year_id !== term.academic_year_id ||
    row.semester !== term.semester
  )
    throw conflict('OFFERING_TERM_DIFFERS', 'The stored term is different');
}

export async function assertDraftable(
  tx: Prisma.TransactionClient,
  tenantId: string,
  dto: DraftCourseOfferingDto,
  target: string | null,
): Promise<void> {
  const year = await tx.academic_years.findFirst({
    where: { id: dto.academic_year_id, tenant_id: tenantId },
    select: { id: true },
  });
  if (!year) throw notFound('Academic year');
  const offered = await tx.course_offerings.findFirst({
    where: {
      tenant_id: tenantId,
      university_course_id: dto.university_course_id,
      academic_year_id: dto.academic_year_id,
      semester: dto.semester,
    },
    select: { id: true },
  });
  if (offered)
    throw conflict('OFFERING_EXISTS', 'This course is already offered then');
  if (!target) return;
  const taken = await tx.course_offering_drafts.findFirst({
    where: {
      tenant_id: tenantId,
      state: 'draft',
      target_offering_id: target,
    },
    select: { id: true },
  });
  if (taken) throw conflict('OFFERING_DRAFT_EXISTS', 'Another draft is open');
}

export async function publishOfferingRow(
  tx: Prisma.TransactionClient,
  actor: OfferingActor,
  draft: course_offering_drafts,
): Promise<void> {
  const { tenantId, userId } = actor;
  const org = draft.organization_id;
  await liveCourseSchool(tx, tenantId, org, draft.university_course_id);
  const now = new Date();
  const facts = {
    university_course_id: draft.university_course_id,
    organization_id: org,
    published_by: userId,
    published_at: now,
  };
  let offeringId = draft.target_offering_id;
  if (offeringId) {
    const { count } = await tx.course_offerings.updateMany({
      where: { id: offeringId, ...unlinkedOfferings(tenantId, org) },
      data: { ...facts, updated_at: now },
    });
    if (count !== 1)
      throw conflict('OFFERING_DRAFT_NOT_OPEN', 'The offering already changed');
  } else {
    const row = await tx.course_offerings.create({
      data: {
        ...facts,
        tenant_id: tenantId,
        academic_year_id: draft.academic_year_id,
        semester: draft.semester,
        is_active: true,
      },
    });
    offeringId = row.id;
  }
  await tx.course_offering_drafts.update({
    where: { id: draft.id, tenant_id: tenantId, state: 'draft' },
    data: {
      state: 'published',
      published_by: userId,
      published_at: now,
      offering_id: offeringId,
      updated_at: now,
    },
  });
}
