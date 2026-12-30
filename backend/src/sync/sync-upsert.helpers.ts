import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  isHodDeptBound,
  assertHodOwnsSubject,
} from '../grades/hod-department-guard';
import { canonicalizeAssessmentGradeRefs } from '../grades/grades-assessment-context.helper';
import { liveAssignmentOnly } from '../teacher/teaching-assignee.helper';

// Roles that may write ANY grade in the tenant via sync — a plain teacher is
// confined to (class_section, subject) pairs they are assigned to. Mirrors
// grades-ownership.service PRIVILEGED_GRADE_ROLES (the online write path). NOTE:
// `hod` is NOT here — R76 dept-binds a plain HOD to their department's subjects
// on the offline write path too (else /sync bypasses the online binding).
const PRIVILEGED_GRADE_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'exam_officer',
];

/** Validate + whitelist a raw sync body against a per-table DTO; rejects any
 *  field not declared on the DTO (the mass-assignment guard). */
export async function validateSyncDto<T extends object>(
  Cls: new () => T,
  raw: Record<string, unknown>,
): Promise<T> {
  const instance = plainToInstance(Cls, raw, {
    enableImplicitConversion: false,
  });
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  if (errors.length) {
    throw new BadRequestException({
      message: 'Sync payload validation failed',
      errors: errors.map((e) => ({
        field: e.property,
        constraints: e.constraints,
      })),
    });
  }
  return instance;
}

/** Stale-base check: throw 409 (with the server record) when the server's row
 *  is newer than the client's known base version. */
export function assertNoConflict(
  serverUpdatedAt: Date | null | undefined,
  baseUpdatedAt: string | undefined,
  serverRecord: Record<string, unknown>,
): void {
  // Without a base there is nothing to compare, and this check admits nothing:
  // every write over a stored row refuses a missing base itself (FR-032).
  if (!serverUpdatedAt || !baseUpdatedAt) return;
  if (serverUpdatedAt.getTime() > new Date(baseUpdatedAt).getTime()) {
    throwSyncConflict(serverRecord);
  }
}

/** FR-032: true only when the base names the stored version. A string that does
 *  not parse, or names any other instant (a later one included), is no base. */
export function isStoredVersion(
  updatedAt: Date,
  baseUpdatedAt: string | undefined,
): boolean {
  return (
    baseUpdatedAt !== undefined &&
    new Date(baseUpdatedAt).getTime() === updatedAt.getTime()
  );
}

/** Return the standard sync conflict after an atomic compare-and-swap loses.
 * The post-failure read is only for response content; the database predicate,
 * not this helper, is what prevents the stale write. */
export function throwSyncConflict(
  serverRecord: Record<string, unknown>,
): never {
  const { tenant_id: _t, ...safe } = serverRecord;
  const updatedAt = serverRecord.updated_at as Date;
  throw new DomainException(
    ErrorCode.SYNC_CONFLICT,
    'Record was modified by another client',
    {
      server_id: serverRecord.id,
      server_updated_at: updatedAt.toISOString(),
      server_record: safe,
    },
  );
}

/** Confirm an FK belongs to the caller's tenant (cross-tenant write guard).
 *  Returns 400 SYNC_DEPENDENCY_MISSING (not 404) so existence in another tenant
 *  is never confirmed. */
export async function assertOwnedInTenant(
  prisma: JoinableDbClient,
  model:
    | 'classes'
    | 'students'
    | 'assessments'
    | 'class_sections'
    | 'subjects'
    | 'terms',
  id: string,
  tenantId: string,
  label: string,
): Promise<void> {
  const where: Record<string, unknown> = { id, tenant_id: tenantId };
  if (model === 'students') where.deleted_at = null;
  const found = await (
    prisma[model] as { findFirst: (a: unknown) => Promise<unknown> }
  ).findFirst({ where, select: { id: true } });
  if (!found) {
    throw new DomainException(
      ErrorCode.SYNC_DEPENDENCY_MISSING,
      `${label} not found in your tenant`,
      { id },
    );
  }
}

/** Confirm EVERY foreign key a synced grade references lives in the caller's
 *  tenant. Without this an offline client could attach a grade to another
 *  tenant's subject / class-section / term (cross-tenant FK injection). */
export async function assertGradeRefsOwned(
  prisma: JoinableDbClient,
  dto: {
    student_id: string;
    assessment_id: string;
    subject_id: string;
    class_section_id: string;
    term_id: string;
  },
  tenantId: string,
): Promise<{ maxMarks: number | null }> {
  await assertOwnedInTenant(
    prisma,
    'students',
    dto.student_id,
    tenantId,
    'Student',
  );
  // An assessment stores its parent classes.id in the misleadingly named
  // class_section_id column. Canonicalize subject/term from that assessment and
  // resolve this student's real section from active enrollment. This runs
  // before assignment authorization so that auth checks the real section, not
  // the parent-class id emitted by legacy/offline clients.
  const contexts = await canonicalizeAssessmentGradeRefs(
    prisma,
    [dto],
    tenantId,
    {
      sectionField: 'class_section_id',
      assessmentErrorCode: ErrorCode.SYNC_DEPENDENCY_MISSING,
      contextErrorCode: ErrorCode.SYNC_DEPENDENCY_MISSING,
    },
  );
  // Load the assessment's REAL max_marks (server-authoritative) instead of the
  // client-supplied dto.max_marks. Kept as a separate narrow read so the shared
  // canonicalizer is concerned only with relational identity.
  const assessment = await prisma.assessments.findFirst({
    where: { id: dto.assessment_id, tenant_id: tenantId },
    select: { id: true, max_marks: true },
  });
  if (!assessment || !contexts.has(dto.assessment_id)) {
    throw new DomainException(
      ErrorCode.SYNC_DEPENDENCY_MISSING,
      'Assessment not found in your tenant',
      { id: dto.assessment_id },
    );
  }
  await assertOwnedInTenant(
    prisma,
    'subjects',
    dto.subject_id,
    tenantId,
    'Subject',
  );
  await assertOwnedInTenant(
    prisma,
    'class_sections',
    dto.class_section_id,
    tenantId,
    'Class section',
  );
  await assertOwnedInTenant(prisma, 'terms', dto.term_id, tenantId, 'Term');
  return {
    maxMarks:
      assessment.max_marks == null ? null : Number(assessment.max_marks),
  };
}

/**
 * Not on the grade write path any more: a synced grade create is admitted by
 * the BP-GRADE-DRAFT-001 grant and GradesOwnershipService.assertCanImport
 * (sync-grade-authority.helper); this label-first check never admits a write.
 *
 * Object-level authorization for a synced grade WRITE, mirroring the online POST
 * /grades path (GradesOwnershipService.assertCanImport). The coarse
 * @Roles(...SYNC_WRITE_ROLES) allowlist is NOT authorization for THIS
 * (class_section, subject): a plain teacher must be assigned to it
 * (class_subjects.teacher_id) or they could forge grades for a class they do
 * not teach via /sync. Privileged roles (admin/principal/hod/exam_officer/…)
 * bypass. Throws ForbiddenException when the teacher is not assigned.
 */
export async function assertSyncGradeAuthorized(
  prisma: JoinableDbClient,
  dto: { class_section_id: string; subject_id: string },
  tenantId: string,
  userId: string | undefined,
  roles: string[] | undefined,
): Promise<void> {
  if (
    !userId ||
    (roles ?? []).some((r) => PRIVILEGED_GRADE_ROLES.includes(r))
  ) {
    return;
  }
  if (isHodDeptBound(roles)) {
    await assertHodOwnsSubject(prisma, {
      userId,
      tenantId,
      subjectId: dto.subject_id,
      roles,
    });
    return;
  }
  const assigned = await prisma.class_subjects.findFirst({
    where: {
      tenant_id: tenantId,
      class_section_id: dto.class_section_id,
      subject_id: dto.subject_id,
      teacher_id: userId,
      ...(await liveAssignmentOnly(prisma, tenantId, userId)),
    },
    select: { id: true },
  });
  if (!assigned) {
    throw new ForbiddenException(
      'You can only write grades for a class/subject you are assigned to',
    );
  }
}

/**
 * Used only for a tombstone revival, after the grant and the assignment check
 * (sync-grade-authority.helper): it narrows, it never admits.
 *
 * Object-level authorization for a synced grade UPDATE-by-id, mirroring the
 * online PATCH /grades/:id path (GradesOwnershipService.assertCanMutate). The
 * assignment gate (assertSyncGradeAuthorized) is NOT enough on UPDATE: a teacher
 * assigned to (class_section, subject) could otherwise overwrite a grade a
 * co-teacher entered for the SAME class/subject — the online PATCH 403s via
 * entered_by ownership. A non-privileged caller may only mutate a grade whose
 * entered_by === userId; privileged roles bypass. Mirrors the entered_by check
 * the sync DELETE path (sync-delete-authz.service) already enforces.
 */
export async function assertSyncGradeMutable(
  prisma: JoinableDbClient,
  tenantId: string,
  subjectId: string,
  existingEnteredBy: string | null | undefined,
  userId: string | undefined,
  roles: string[] | undefined,
): Promise<void> {
  if ((roles ?? []).some((r) => PRIVILEGED_GRADE_ROLES.includes(r))) {
    return;
  }
  // R76: a plain HOD is dept-bound on the offline UPDATE path too.
  if (isHodDeptBound(roles) && userId) {
    await assertHodOwnsSubject(prisma, { userId, tenantId, subjectId, roles });
    return;
  }
  if (existingEnteredBy && existingEnteredBy !== userId) {
    throw new ForbiddenException('You can only modify grades you entered');
  }
}
