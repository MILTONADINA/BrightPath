import type { Prisma } from '@prisma/client';

type GovernanceReader = Pick<
  Prisma.TransactionClient,
  'research_governance_decisions'
>;

/** An effective recorded ending is terminal. Rows recorded outside the ledger
 * (owner grants, OWNER-GRANT-001) keep their authority until an ending names
 * them.
 */
export async function governanceResourceEnded(
  db: GovernanceReader,
  tenantId: string,
  organizationId: string,
  resourceId: string,
  at: Date,
): Promise<boolean> {
  return !!(await db.research_governance_decisions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      resource_id: resourceId,
      action: { in: ['end', 'revoke'] },
      valid_from: { lte: at },
    },
    select: { id: true },
  }));
}

/** The ledger's own current read: a recorded origin with no effective ending. */
export async function currentGovernanceResource(
  db: GovernanceReader,
  tenantId: string,
  organizationId: string,
  resourceId: string,
  action: 'appoint' | 'issue',
  at: Date,
): Promise<boolean> {
  if (!tenantId || !organizationId || !resourceId) return false;
  const scope = {
    tenant_id: tenantId,
    organization_id: organizationId,
    resource_id: resourceId,
  };
  const origin = await db.research_governance_decisions.findFirst({
    where: {
      ...scope,
      action,
      valid_from: { lte: at },
      valid_to: { gt: at },
    },
    select: { id: true },
  });
  if (!origin) return false;
  const ending = await db.research_governance_decisions.findFirst({
    where: {
      ...scope,
      action: action === 'appoint' ? 'end' : 'revoke',
      valid_from: { lte: at },
    },
    select: { id: true },
  });
  return !ending;
}
