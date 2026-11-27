import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { rightsCaseDedupeKey } from '../privacy-rights/rights-case-policy.helper';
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

/** Throws unless `caseId` is an approved, in-scope ERASURE case for `subjectUserId`. */
export async function assertApprovedErasureCase(
  tx: CaseReader,
  tenantId: string,
  subjectUserId: string,
  caseId: string,
  actor?: GdprActorContext,
): Promise<void> {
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
    return;
  if (row.subject_ref === subjectUserId) return;
  if (row.subject_ref) {
    const learner = await tx.students.findFirst({
      where: {
        id: row.subject_ref,
        tenant_id: tenantId,
        profile_id: subjectUserId,
      },
      select: { id: true },
    });
    if (learner) return;
  }
  throw new ForbiddenException(NOT_APPROVED);
}
