import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateGradeDto } from './dto/create-grade.dto';
import { GradesOwnershipService } from './grades-ownership.service';
import { canonicalizeAssessmentGradeRefs } from './grades-assessment-context.helper';

/**
 * Server-authoritative tenant enforcement for grade writes.
 *
 * Grade create/upsert/bulk endpoints accept a `tenant_id` on the body (the DTO
 * requires it), but it must NEVER be trusted — an authenticated teacher could
 * otherwise inject grades into another tenant by sending a foreign tenant_id /
 * student_id. This resolves the caller's tenant from their profile, forces it
 * onto every dto, and confirms each referenced student belongs to it.
 *
 * Throws TENANT_NOT_FOUND (404) when the caller has no tenant context, and
 * AUTH_TENANT_MISMATCH (403) when any referenced student is outside the tenant.
 */
export async function scopeGradesToCaller(
  prisma: PrismaService,
  dtos: CreateGradeDto[],
  userId: string,
): Promise<string> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) {
    throw new DomainException(
      ErrorCode.TENANT_NOT_FOUND,
      'No tenant context for the current user',
      { userId },
    );
  }
  const tenantId = profile.tenant_id;

  for (const dto of dtos) dto.tenant_id = tenantId;

  const studentIds = [...new Set(dtos.map((d) => d.student_id))];
  if (studentIds.length > 0) {
    const owned = await prisma.students.findMany({
      where: { id: { in: studentIds }, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
      take: studentIds.length,
    });
    const ownedIds = new Set(owned.map((s) => s.id));
    const foreign = studentIds.filter((id) => !ownedIds.has(id));
    if (foreign.length > 0) {
      throw new DomainException(
        ErrorCode.AUTH_TENANT_MISMATCH,
        'One or more students are not in your tenant',
        { studentIds: foreign },
      );
    }
  }

  // The assessment owns subject/term/parent-class. Resolve the real
  // class_sections.id per student from their active enrollment before the FK
  // and teacher-assignment guards run. Never trust the redundant client ids:
  // assessments.class_section_id is actually a classes.id, while grades needs
  // a class_sections.id.
  await canonicalizeAssessmentGradeRefs(prisma, dtos, tenantId, {
    sectionField: 'class_id',
    assessmentErrorCode: ErrorCode.AUTH_TENANT_MISMATCH,
    contextErrorCode: ErrorCode.VALIDATION_FIELD_REQUIRED,
  });

  // R7-07 sibling: the student check above is not enough. The subject_id /
  // assessment_id / class_id / term_id on each dto are equally client-supplied,
  // so a teacher could attach a grade to another tenant's subject, assessment,
  // class section, or term. Confirm every referenced FK is the caller's too.
  await assertGradeRefsToCaller(prisma, dtos, tenantId);

  return tenantId;
}

/**
 * Object-level authorization for grade WRITE paths (create / bulk-create /
 * upsert / bulk-upsert).
 *
 * scopeGradesToCaller proves the referenced rows are all in the caller's
 * tenant, but NOT that a plain teacher is allowed to grade THIS class+subject.
 * Without this, a teacher could create/upsert grades for a (class, subject)
 * they are not assigned to — broken object-level auth, mirroring the IDOR the
 * PATCH/DELETE/publish paths already block via assertCanMutate.
 *
 * Because the bulk paths accept an ARRAY whose dtos carry MANY distinct
 * (class_id, subject_id) pairs, a single body check is insufficient: we map
 * every dto to its (class_section_id, subject_id) pair and hand the full list
 * to assertCanImportMany, which dedupes the pairs and asserts EACH one
 * (class_subjects.teacher_id) before any write. Privileged roles
 * (admin/principal/exam_officer/HOD-of-dept, per PRIVILEGED_GRADE_ROLES) bypass.
 *
 * Runs scopeGradesToCaller FIRST so the tenant is the server-resolved caller
 * tenant (never the body tenant_id) and the ownership lookup is tenant-safe.
 * Returns the resolved tenant id for callers that need it.
 */
export async function scopeAndAuthorizeGradeWrites(
  prisma: PrismaService,
  ownership: GradesOwnershipService,
  dtos: CreateGradeDto[],
  userId: string,
  roles?: string[],
): Promise<string> {
  const tenantId = await scopeGradesToCaller(prisma, dtos, userId);
  const pairs = dtos.map((d) => ({
    classSectionId: d.class_id,
    subjectId: d.subject_id,
  }));
  await ownership.assertCanImportMany(pairs, tenantId, userId, roles);
  // HIGH: the create path rejected marks_obtained > assessment.max_marks, but
  // /grades/upsert + /grades/bulk-upsert routed straight to the upsert service
  // and skipped it → percentage > 100% + a Decimal(5,2) overflow → 5xx.
  // Centralize the invariant here so create / upsert / bulkUpsert all enforce
  // it (GRADE_OUT_OF_RANGE, 4xx) against the ASSESSMENT max_marks (not dto).
  await assertGradeMarksWithinMax(prisma, dtos, tenantId);
  return tenantId;
}

/** Batch-check that the ids exist within the tenant; returns the foreign ones. */
async function foreignIds(
  query: (ids: string[]) => Promise<{ id: string }[]>,
  ids: string[],
): Promise<string[]> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return [];
  const owned = await query(unique);
  const ownedIds = new Set(owned.map((r) => r.id));
  return unique.filter((id) => !ownedIds.has(id));
}

/**
 * Server-authoritative FK enforcement for grade writes.
 *
 * scopeGradesToCaller only proves the referenced *students* are the caller's.
 * The subject_id / assessment_id / class_id / term_id on each dto are equally
 * client-supplied, so a teacher could otherwise attach a grade to a
 * foreign-tenant subject, assessment, class section, or term. This confirms
 * every referenced FK belongs to the caller's tenant and rejects the write
 * (AUTH_TENANT_MISMATCH, 403) on the first table that has a foreign reference.
 *
 * Call AFTER scopeGradesToCaller so `tenantId` is the resolved caller tenant.
 */
export async function assertGradeRefsToCaller(
  prisma: PrismaService,
  dtos: CreateGradeDto[],
  tenantId: string,
): Promise<void> {
  const checks: { field: string; foreign: string[] }[] = [
    {
      field: 'subjects',
      foreign: await foreignIds(
        (ids) =>
          prisma.subjects.findMany({
            where: { id: { in: ids }, tenant_id: tenantId },
            select: { id: true },
            take: ids.length,
          }),
        dtos.map((d) => d.subject_id),
      ),
    },
    {
      field: 'assessments',
      foreign: await foreignIds(
        (ids) =>
          prisma.assessments.findMany({
            where: { id: { in: ids }, tenant_id: tenantId },
            select: { id: true },
            take: ids.length,
          }),
        dtos.map((d) => d.assessment_id),
      ),
    },
    {
      field: 'class_sections',
      foreign: await foreignIds(
        (ids) =>
          prisma.class_sections.findMany({
            where: { id: { in: ids }, tenant_id: tenantId },
            select: { id: true },
            take: ids.length,
          }),
        dtos.map((d) => d.class_id),
      ),
    },
    {
      field: 'terms',
      foreign: await foreignIds(
        (ids) =>
          prisma.terms.findMany({
            where: { id: { in: ids }, tenant_id: tenantId, retired_at: null },
            select: { id: true },
            take: ids.length,
          }),
        dtos.map((d) => d.term_id),
      ),
    },
  ];
  for (const { field, foreign } of checks) {
    if (foreign.length > 0) {
      throw new DomainException(
        ErrorCode.AUTH_TENANT_MISMATCH,
        `One or more ${field} are not in your tenant`,
        { field, ids: foreign },
      );
    }
  }
}

/**
 * Domain invariant: marks_obtained must never exceed the referenced
 * ASSESSMENT's max_marks (not the dto's own max_marks). The create path
 * (grades-crud.service.ts) enforced this, but upsert / bulk-upsert routed
 * straight through and admitted e.g. 9999/10 → percentage > 100% and a
 * Decimal(5,2) overflow → 5xx. Wired into scopeAndAuthorizeGradeWrites so
 * create / upsert / bulkUpsert all reject it with GRADE_OUT_OF_RANGE (400)
 * before any write. Call AFTER scoping so `tenantId` is the resolved caller
 * tenant and the max_marks read is tenant-safe.
 */
export async function assertGradeMarksWithinMax(
  prisma: PrismaService,
  dtos: CreateGradeDto[],
  tenantId: string,
): Promise<void> {
  const assessmentIds = [...new Set(dtos.map((d) => d.assessment_id))];
  if (assessmentIds.length === 0) return;
  const assessments = await prisma.assessments.findMany({
    where: { id: { in: assessmentIds }, tenant_id: tenantId },
    select: { id: true, max_marks: true },
    take: assessmentIds.length,
  });
  const maxByAssessment = new Map(
    assessments.map((a) => [a.id, Number(a.max_marks)]),
  );
  for (const dto of dtos) {
    const max = maxByAssessment.get(dto.assessment_id);
    if (max != null && !Number.isNaN(max) && dto.marks_obtained > max) {
      throw new DomainException(
        ErrorCode.GRADE_OUT_OF_RANGE,
        `Marks obtained (${dto.marks_obtained}) cannot exceed assessment max marks (${max})`,
        { marksObtained: dto.marks_obtained, maxMarks: max },
      );
    }
  }
}
