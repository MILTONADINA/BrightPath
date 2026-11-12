import { PrismaService } from '../prisma/prisma.service';

export type PolicyInForce =
  | {
      state: 'IN_FORCE';
      id: string;
      accountingPolicyVersionId: string | null;
    }
  | { state: 'NO_VERSION_IN_FORCE' }
  | { state: 'UNVERSIONED' };

/**
 * FR-002 (BP-BLUEPRINT-0750-001): which immutable policy version governs a
 * category at one school on `asOf`. A category with versions is governed only by
 * them: when none covers the date the answer is NO_VERSION_IN_FORCE (the caller
 * denies, never falls back to the mutable columns). A category that has never
 * had a version is UNVERSIONED and keeps the transitional column check.
 */
export async function policyInForce(
  prisma: Pick<PrismaService, 'asset_class_policy_versions'>,
  tenantId: string,
  categoryId: string,
  organizationId: string,
  asOf: Date,
): Promise<PolicyInForce> {
  const scope = {
    tenant_id: tenantId,
    category_id: categoryId,
    organization_id: organizationId,
  };
  const current = await prisma.asset_class_policy_versions.findFirst({
    where: {
      ...scope,
      effective_from: { lte: asOf },
      OR: [{ effective_to: null }, { effective_to: { gt: asOf } }],
    },
    select: { id: true, accounting_policy_version_id: true },
  });
  if (current) {
    return {
      state: 'IN_FORCE',
      id: current.id,
      accountingPolicyVersionId: current.accounting_policy_version_id ?? null,
    };
  }
  const any = await prisma.asset_class_policy_versions.findFirst({
    where: scope,
    select: { id: true },
  });
  return { state: any ? 'NO_VERSION_IN_FORCE' : 'UNVERSIONED' };
}
