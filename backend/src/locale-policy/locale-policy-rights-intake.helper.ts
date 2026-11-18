import type { Prisma } from '@prisma/client';
import type { RightsAuthorityState } from './locale-policy-rights-authority.service';

type Tx = Prisma.TransactionClient;

/**
 * Subject resolution for intake (FR-015). Looked up under tenant AND school
 * predicates; the result is never returned to the requester, so an existing,
 * absent, soft-deleted or other-tenant subject all produce the same receipt.
 */
export async function resolveSubjectRef(
  tx: Pick<Tx, 'students'>,
  tenantId: string,
  organizationId: string,
  subjectIdentifier: string,
): Promise<string | null> {
  const student = await tx.students.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      admission_number: subjectIdentifier.normalize('NFC').trim(),
    },
    select: { id: true },
  });
  return student?.id ?? null;
}

/** The addressed school must be a school of the caller's tenant (server-checked). */
export async function schoolInTenant(
  tx: Pick<Tx, 'organizations'>,
  tenantId: string,
  organizationId: string,
): Promise<boolean> {
  const school = await tx.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  return school !== null;
}

/**
 * Case state after an attempt. A case only opens for processing once a verified
 * requester exists and the subject resolved; otherwise it waits visibly. The
 * jurisdiction is required for a deadline; without it the case is held as
 * `jurisdiction_pending`, never given a default deadline (FR-010).
 */
export function intakeCaseState(input: {
  subjectResolved: boolean;
  anyVerified: boolean;
  jurisdictionConfigured: boolean;
}): string {
  if (!input.jurisdictionConfigured) return 'jurisdiction_pending';
  if (!input.subjectResolved) return 'subject_unresolved';
  if (!input.anyVerified) return 'awaiting_verification';
  return 'open';
}

export function attemptAuthority(
  subjectRef: string | null,
  verified: RightsAuthorityState,
): RightsAuthorityState {
  return subjectRef === null ? 'unverified' : verified;
}
