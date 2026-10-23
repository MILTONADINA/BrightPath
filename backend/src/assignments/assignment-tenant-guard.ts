import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  LMS_ASSIGNMENT_METADATA_SELECT,
  requireAssignmentMetadataSchema,
} from './assignment-pending-schema.helper';

// Roles allowed to manage ANY assignment in the tenant. A plain teacher may
// only manage assignments they created.
const PRIVILEGED_ASSIGNMENT_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'hod',
  'exam_officer',
];

/**
 * Object-level authz for assignment mutations: a non-privileged caller (plain
 * teacher) may only mutate assignments they created. Privileged roles manage
 * any. Throws ForbiddenException on a foreign-owned assignment.
 */
export function assertAssignmentMutator(
  createdBy: string | null,
  userId: string,
  roles?: string[],
): void {
  const privileged = (roles ?? []).some((r) =>
    PRIVILEGED_ASSIGNMENT_ROLES.includes(r),
  );
  if (!privileged && createdBy !== userId) {
    throw new ForbiddenException('You can only modify your own assignments');
  }
}

/**
 * R10-06: Tenant guard for the client-supplied assignment FK columns.
 *
 * lms_assignments.create/update write course_id, class_id (aliased
 * class_section_id on the DTO) and subject_id straight from the request body.
 * The Prisma DB role bypasses RLS, so a bare FK only needs to exist in SOME
 * tenant — a tenant-A teacher could otherwise point an assignment at tenant B's
 * course/class/subject, and the later findAll/findOne include:{courses,classes}
 * join would render that foreign tenant's records. Confirm every referenced FK
 * belongs to the caller's already-trusted tenant (403 on a foreign reference)
 * BEFORE the write — on the UPDATE path too, since re-pointing an owned row at a
 * foreign FK is the same hole. Mirrors assessment-tenant-guard.
 */
export async function assertAssignmentRefsInTenant(
  prisma: PrismaService,
  tenantId: string,
  refs: {
    course_id?: string | null;
    class_id?: string | null;
    term_id?: string | null;
    subject_id?: string | null;
  },
): Promise<void> {
  await assertRefOwned('course', refs.course_id, (id) =>
    prisma.courses.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  await assertRefOwned('class', refs.class_id, (id) =>
    prisma.classes.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  await assertRefOwned('subject', refs.subject_id, (id) =>
    prisma.subjects.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
  await assertRefOwned('term', refs.term_id, (id) =>
    prisma.terms.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    }),
  );
}

async function assertRefOwned(
  label: string,
  id: string | null | undefined,
  lookup: (id: string) => Promise<{ id: string } | null>,
): Promise<void> {
  if (!id) return;
  const owned = await lookup(id);
  if (!owned) {
    throw new ForbiddenException(
      `The referenced ${label} is not in your tenant`,
    );
  }
}

/**
 * Idempotency guard for assignment creation. The portal sends no
 * X-Idempotency-Key, so the global IdempotencyInterceptor cannot cover a
 * double-submit of the assignment form — without this, an impatient teacher
 * double-clicking "Create" duplicates the LMS assignment (and its grading
 * surface). Look up an existing row by the natural key
 * (tenant_id, course_id, class_id, subject_id, title, due_date) and let the caller return
 * it instead of inserting a duplicate. Nullable FKs/due_date match as null so a
 * same-titled assignment with no course/class/due-date still dedups. Mirrors
 * findDuplicateAssessment.
 *
 * The caller holds a transaction-scoped advisory lock on this key before using
 * the result, so the lookup is a database-serialized decision.
 */
export function findDuplicateAssignment(
  prisma: PrismaService,
  key: {
    tenantId: string;
    title: string;
    course_id?: string | null;
    class_id?: string | null;
    subject_id?: string | null;
    term_id?: string | null;
    assignment_type?: string | null;
    due_date?: string | Date | null;
  },
): Promise<{ id: string } | null> {
  return requireAssignmentMetadataSchema(() =>
    prisma.lms_assignments.findFirst({
      where: assignmentNaturalKeyWhere(key),
      select: { id: true },
    }),
  );
}

function assignmentNaturalKeyWhere(key: {
  tenantId: string;
  title: string;
  course_id?: string | null;
  class_id?: string | null;
  subject_id?: string | null;
  term_id?: string | null;
  assignment_type?: string | null;
  due_date?: string | Date | null;
}) {
  return {
    tenant_id: key.tenantId,
    title: key.title,
    course_id: key.course_id ?? null,
    class_id: key.class_id ?? null,
    subject_id: key.subject_id ?? null,
    term_id: key.term_id ?? null,
    assignment_type: key.assignment_type ?? null,
    due_date: key.due_date ?? null,
  };
}

function buildAssignmentCreateData(
  tenantId: string,
  userId: string,
  dto: CreateAssignmentDto,
) {
  return {
    tenant_id: tenantId,
    course_id: dto.course_id,
    class_id: dto.class_section_id,
    subject_id: dto.subject_id,
    assignment_type: dto.assignment_type,
    term_id: dto.term_id,
    title: dto.title,
    // lms_assignments.description is NOT NULL; honour the optional DTO.
    description: dto.description ?? '',
    instructions: dto.instructions,
    due_date: dto.due_date,
    max_score: dto.total_points,
    allow_late_submission: dto.allow_late_submission,
    late_penalty_percent: dto.late_penalty_percent,
    created_by: userId,
    // Publication state is the boolean is_published column.
    is_published: dto.status === 'published',
  };
}

/**
 * Idempotent create for the LMS assignments path: returns the existing row (via
 * findDuplicateAssignment) on a double-submit, else inserts a new one. Kept out
 * of the service to stay under the 200-line service limit. Mirrors
 * dedupeOrCreateAssessment.
 */
export async function dedupeOrCreateAssignment(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  dto: CreateAssignmentDto,
) {
  const key = [
    tenantId,
    userId,
    dto.title,
    dto.course_id ?? null,
    dto.class_section_id ?? null,
    dto.subject_id ?? null,
    dto.term_id,
    dto.assignment_type,
    dto.due_date ?? null,
  ];
  return requireAssignmentMetadataSchema(() =>
    withNaturalKeyLock(prisma, 'lms-assignment', key, async (tx) => {
      const naturalKey = assignmentNaturalKeyWhere({
        tenantId,
        title: dto.title,
        course_id: dto.course_id,
        class_id: dto.class_section_id,
        subject_id: dto.subject_id,
        term_id: dto.term_id,
        assignment_type: dto.assignment_type,
        due_date: dto.due_date,
      });
      // A double-submit is by the SAME creator; another user's assignment with
      // the same natural key is not a duplicate and must never be returned.
      const dup = await tx.lms_assignments.findFirst({
        where: { ...naturalKey, created_by: userId },
        select: { id: true },
      });
      if (dup) {
        return tx.lms_assignments.findFirst({
          where: { id: dup.id, tenant_id: tenantId },
          select: LMS_ASSIGNMENT_METADATA_SELECT,
        });
      }
      return tx.lms_assignments.create({
        data: buildAssignmentCreateData(tenantId, userId, dto),
        select: LMS_ASSIGNMENT_METADATA_SELECT,
      });
    }),
  );
}

/**
 * Build the lms_assignments UPDATE payload from a (partial) UpdateAssignmentDto.
 * Submission-policy fields (allow_late_submission, late_penalty_percent) and
 * is_published are only included when the caller actually supplied them, so a
 * partial PATCH never silently resets the late-submission window or unpublishes.
 * Extracted here to keep AssignmentsService under its 200-line limit.
 */
export function buildAssignmentUpdateData(dto: UpdateAssignmentDto) {
  return {
    title: dto.title,
    description: dto.description,
    instructions: dto.instructions,
    due_date: dto.due_date,
    // Re-pointable FKs: an undefined value is a no-op in Prisma, so a partial
    // PATCH that omits these leaves them untouched. Previously course_id and
    // subject_id were dropped, so editing an assignment's course/subject was
    // silently ignored. Both are tenant-validated in update() before write.
    course_id: dto.course_id,
    class_id: dto.class_section_id,
    subject_id: dto.subject_id,
    assignment_type: dto.assignment_type,
    term_id: dto.term_id,
    max_score: dto.total_points,
    ...(dto.allow_late_submission !== undefined
      ? { allow_late_submission: dto.allow_late_submission }
      : {}),
    ...(dto.late_penalty_percent !== undefined
      ? { late_penalty_percent: dto.late_penalty_percent }
      : {}),
    // Map status → is_published (the real column); skip when not provided.
    ...(dto.status !== undefined
      ? { is_published: dto.status === 'published' }
      : {}),
  };
}
