import type { Prisma } from '@prisma/client';

/** The end of the bound employment terms, when an active employment exists. */
export interface BoundContractTerms {
  effectiveTo: Date | null;
}

/**
 * feature-16 FR-004 (BP-EMPLOYMENT-CONTRACT-END-001): a contract end is checked
 * against the bound contract, the CURRENT version of the staff row's active
 * employment (feature 17 append-only terms). A renewal appears as a newer
 * version whose end is later or open, so it is read from history, never
 * rewritten. Returns null when the staff row has no active employment, in
 * which case only the staff contract end date gate applies.
 */
export async function loadBoundContractTerms(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  staffId: string,
): Promise<BoundContractTerms | null> {
  const employment = await tx.hr_employments.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      staff_id: staffId,
      status: 'active',
    },
    select: { id: true, current_version: true, effective_to: true },
    orderBy: [{ effective_from: 'desc' }, { id: 'desc' }],
  });
  if (!employment) return null;
  const version = await tx.hr_employment_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      employment_id: employment.id,
      version: employment.current_version,
    },
    select: { effective_to: true },
  });
  return {
    effectiveTo: version ? version.effective_to : employment.effective_to,
  };
}
