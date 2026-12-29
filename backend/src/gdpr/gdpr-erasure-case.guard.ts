import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { rightsCaseDedupeKey } from '../privacy-rights/rights-case-policy.helper';
import { readSubjectLegalHold } from '../platform/tenant-lifecycle/legal-holds/privacy-register-legal-holds';
import { erasedTenantGrantSchools } from './gdpr-canonical-membership.helper';
import type { GdprActorContext } from './gdpr-subject-organization.guard';

/**
 * DEC-ERASURE (decided 2026-11-18; feature 83 FR-012/FR-013/US-83.11).
 *
 * Attendance registers, grades and financial records are statutory school
 * records retained by design: the erasure cascade never deletes or soft-deletes
 * them, whoever asks. Everything else the cascade touches is erased only from
 * an ERASURE rights case the school has decided GRANTED or PARTIAL and is now
 * fulfilling, for the same subject, inside the caller's school scope.
 */
export const RETAINED_RECORD_CLASSES = [
  'attendance',
  'grades',
  'financial',
] as const;

const NOT_APPROVED =
  'Erasure runs only from an approved erasure case for this person';

type CaseReader = Pick<Prisma.TransactionClient, 'rights_cases' | 'students'>;

type ApprovedCase = {
  organization_id: string | null;
  subject_ref: string | null;
};

/** Throws unless `caseId` is an approved, in-scope ERASURE case for `subjectUserId`. */
export async function assertApprovedErasureCase(
  tx: CaseReader,
  tenantId: string,
  subjectUserId: string,
  caseId: string,
  actor?: GdprActorContext,
): Promise<void> {
  await approvedErasureCase(tx, tenantId, subjectUserId, caseId, actor);
}

/** The same check, answering the case's school and subject reference. */
export async function approvedErasureCase(
  tx: CaseReader,
  tenantId: string,
  subjectUserId: string,
  caseId: string,
  actor?: GdprActorContext,
): Promise<ApprovedCase> {
  if (!caseId) throw new ForbiddenException(NOT_APPROVED);
  const row = await tx.rights_cases.findFirst({
    where: {
      id: caseId,
      tenant_id: tenantId,
      case_type: 'ERASURE',
      status: 'FULFILLING',
      decision: { in: ['GRANTED', 'PARTIAL'] },
    },
    select: { organization_id: true, dedupe_key: true, subject_ref: true },
  });
  if (!row) throw new ForbiddenException(NOT_APPROVED);

  // A school-scoped handler may run only a case filed under one of its schools;
  // a tenant-level case needs a tenant-wide handler (deny by default).
  const scope = actor?.organizationScope;
  if (
    actor &&
    (!scope || !scopeCoversOrganization(scope, row.organization_id))
  ) {
    throw new ForbiddenException(NOT_APPROVED);
  }

  // Self-opened and staff-opened cases key on the subject's profile id; a
  // verified case may instead name the learner row the profile owns.
  if (
    row.dedupe_key === rightsCaseDedupeKey(tenantId, subjectUserId, 'ERASURE')
  )
    return row;
  if (row.subject_ref === subjectUserId) return row;
  if (row.subject_ref) {
    const learner = await tx.students.findFirst({
      where: {
        id: row.subject_ref,
        tenant_id: tenantId,
        profile_id: subjectUserId,
      },
      select: { id: true },
    });
    if (learner) return row;
  }
  throw new ForbiddenException(NOT_APPROVED);
}

export type HoldReader = Pick<
  Prisma.TransactionClient,
  | 'privacy_legal_holds'
  | 'students'
  | 'staff'
  | 'guardians'
  | 'user_roles'
  | 'profiles'
  | 'clinic_visits'
  | '$queryRaw'
>;

/**
 * Feature 83 FR-013: a legal hold wins over erasure. Refuses while the privacy
 * legal-hold register holds the person, and when it cannot be read. Run it in
 * the erasure transaction, only for a run that would erase. The refusal
 * carries no hold ground, authority, subject or id.
 *
 * Holds kept by other modules (conduct, counseling, communication evidence,
 * files, security incidents, discussions) are NOT read here.
 */
export async function assertNoErasureLegalHold(
  tx: HoldReader,
  tenantId: string,
  subjectUserId: string,
  approved: ApprovedCase,
): Promise<void> {
  // Soft-deleted rows count: the erasure reaches them too.
  const learners = await tx.students.findMany({
    // prisma-scan-allow-unbounded: one identity's learner rows (~1); a cap
    // could miss the row a hold names and erase a held person.
    where: { profile_id: subjectUserId, tenant_id: tenantId },
    select: { id: true, organization_id: true },
  });
  const staff = await tx.staff.findMany({
    // prisma-scan-allow-unbounded: one identity's staff rows, as above.
    where: {
      tenant_id: tenantId,
      OR: [{ user_id: subjectUserId }, { profile_id: subjectUserId }],
    },
    select: { id: true, organization_id: true },
  });
  const guardians = await tx.guardians.findMany({
    // prisma-scan-allow-unbounded: one identity's guardian rows, as above.
    where: { tenant_id: tenantId, user_id: subjectUserId },
    select: { id: true },
  });
  const roles = await tx.user_roles.findMany({
    // prisma-scan-allow-unbounded: the complete school provenance decides; a
    // cap could omit the school that holds the person.
    where: { user_id: subjectUserId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  const profile = await tx.profiles.findFirst({
    where: { id: subjectUserId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  // A school the learner has left still has its visits restricted or deleted.
  const visits = await tx.clinic_visits.findMany({
    // prisma-scan-allow-unbounded: same complete-provenance decision.
    where: {
      tenant_id: tenantId,
      student_id: { in: learners.map((row) => row.id) },
    },
    select: { organization_id: true },
    distinct: ['organization_id'],
  });

  // Canonical grants have no user_roles row; the erasure ends them too.
  const grantSchools = await erasedTenantGrantSchools(
    tx,
    subjectUserId,
    tenantId,
  );

  const schools = [
    approved,
    ...learners,
    ...staff,
    ...roles,
    ...visits,
    ...(profile ? [profile] : []),
  ]
    .map((row) => row.organization_id)
    .concat(grantSchools)
    .filter((id): id is string => Boolean(id));
  // A tenant-wide role or grant, or no school at all, leaves none to narrow to.
  const anySchool =
    roles.some((row) => row.organization_id === null) ||
    grantSchools.includes(null) ||
    schools.length === 0;

  const reading = await readSubjectLegalHold(tx, {
    tenantId,
    subjectRefs: [
      subjectUserId,
      approved.subject_ref,
      ...[...learners, ...staff, ...guardians].map((row) => row.id),
    ].filter((ref): ref is string => Boolean(ref)),
    organizationIds: anySchool ? null : [...new Set(schools)],
  });
  if (reading === 'held') {
    throw new DomainException(
      ErrorCode.RIGHTS_ERASURE_LEGAL_HOLD,
      'Erasure is refused while a legal hold covers this person',
    );
  }
  if (reading === 'unknown') {
    throw new DomainException(
      ErrorCode.RIGHTS_ERASURE_LEGAL_HOLD_UNREADABLE,
      'Legal holds could not be read, so nothing was erased',
    );
  }
}
