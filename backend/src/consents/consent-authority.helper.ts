/**
 * Feature 83 FR-007 / US-83.5: who may give, withdraw or be the subject of a
 * scoped consent grant. Tenant comes only from the verified principal; the
 * school comes from the subject record or the route-authorizing role rows
 * (ADR-006); every read carries explicit tenant and school predicates because
 * Prisma (service_role) bypasses RLS.
 */
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  requiredOrganizationRecordScopeWhere,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import type { PrivacyActor } from '../privacy-rights/privacy-rights-scope.helper';
import type {
  ConsentAuthority,
  ConsentDefect,
} from '../privacy-rights/consent-scope.helper';
import type { ConsentSubjectKind } from './consent-age-basis';
import { identityRelationshipsEnabled } from '../identity/learner-relationship-live-set.helper';
import {
  GUARDIAN_PATH_PROJECTION,
  learnerPathAllowed,
} from '../identity/learner-relationship-path-narrowing.helper';

type Db = Prisma.TransactionClient;

/** The single non-disclosing refusal for absent or out-of-scope grants. */
export function consentGrantNotFound(): DomainException {
  return new DomainException(
    ErrorCode.CONSENT_GRANT_NOT_FOUND,
    'No matching consent grant or subject was found',
  );
}

export function consentGrantRefused(code: ConsentDefect): DomainException {
  return new DomainException(
    ErrorCode.CONSENT_GRANT_REFUSED,
    'The consent grant does not satisfy the required scope or authority',
    { code },
  );
}

/**
 * A guardian relationship is current while the guardian's account is linked
 * to the student in the same tenant and the student is not soft-deleted.
 * Flag identity.relationships ON (FR-012, BP-BLUEPRINT-0349-R01-AC-001): the
 * grantor must also hold a live learner_summary relationship for the student
 * in the student's own school; a revoked, disputed or expired relationship
 * ends representative authority despite the legacy link. Flag OFF: unchanged.
 */
export async function representativeRelationshipCurrent(
  db: Db,
  tenantId: string,
  grantorUserId: string,
  studentId: string,
): Promise<boolean> {
  const link = await db.student_guardians.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      guardians: { tenant_id: tenantId, user_id: grantorUserId },
      students: { tenant_id: tenantId, deleted_at: null },
    },
    select: { id: true },
  });
  if (link === null) return false;
  if (!identityRelationshipsEnabled()) return true;
  const student = await db.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  if (!student) return false;
  return learnerPathAllowed(
    db,
    tenantId,
    [student.organization_id],
    grantorUserId,
    studentId,
    GUARDIAN_PATH_PROJECTION,
  );
}

/**
 * The school a grant is filed under. A student subject files under the
 * student's own school, which the caller's scope must cover; a user subject
 * files under one school of the caller's scope.
 */
export async function subjectOrganization(
  db: Db,
  actor: PrivacyActor,
  subjectKind: ConsentSubjectKind,
  subjectRef: string,
  requested: string | undefined,
): Promise<string> {
  if (subjectKind === 'STUDENT') {
    const student = await db.students.findFirst({
      where: {
        id: subjectRef,
        tenant_id: actor.tenantId,
        deleted_at: null,
        ...(requiredOrganizationRecordScopeWhere(
          actor.scope,
        ) as Prisma.studentsWhereInput),
      },
      select: { organization_id: true },
    });
    if (!student) throw consentGrantNotFound();
    if (requested !== undefined && requested !== student.organization_id) {
      throw consentGrantNotFound();
    }
    return student.organization_id;
  }
  if (requested !== undefined) {
    if (!scopeCoversOrganization(actor.scope, requested)) {
      throw consentGrantNotFound();
    }
    return requested;
  }
  if (!actor.scope.tenantWide && actor.scope.organizationIds.length === 1) {
    return actor.scope.organizationIds[0];
  }
  // A tenant-wide or multi-school caller must name the school explicitly.
  throw consentGrantNotFound();
}

/**
 * Verify the authority the caller claims. SUBJECT: the caller is the user
 * subject. REPRESENTATIVE: the caller is a currently related guardian of the
 * student subject. Anything else is refused; authority is never inferred.
 */
export async function verifyClaimedAuthority(
  db: Db,
  actor: PrivacyActor,
  claimed: ConsentAuthority,
  subjectKind: ConsentSubjectKind,
  subjectRef: string,
): Promise<{ relationshipCurrent: boolean }> {
  if (claimed === 'SUBJECT') {
    if (subjectKind !== 'USER' || subjectRef !== actor.userId) {
      throw consentGrantRefused('CONSENT.AUTHORITY.INVALID');
    }
    return { relationshipCurrent: false };
  }
  if (subjectKind !== 'STUDENT' || subjectRef === actor.userId) {
    throw consentGrantRefused('CONSENT.AUTHORITY.INVALID');
  }
  const current = await representativeRelationshipCurrent(
    db,
    actor.tenantId,
    actor.userId,
    subjectRef,
  );
  if (!current) throw consentGrantRefused('CONSENT.AUTHORITY.INVALID');
  return { relationshipCurrent: true };
}

/** May this caller withdraw the grant? The grantor, the user subject, or a
 * currently related representative of the student subject. */
export async function mayWithdraw(
  db: Db,
  actor: PrivacyActor,
  grant: { grantor_ref: string; subject_kind: string; subject_ref: string },
): Promise<boolean> {
  if (grant.grantor_ref === actor.userId) return true;
  if (grant.subject_kind === 'USER') return grant.subject_ref === actor.userId;
  if (grant.subject_kind !== 'STUDENT') return false;
  return representativeRelationshipCurrent(
    db,
    actor.tenantId,
    actor.userId,
    grant.subject_ref,
  );
}
