import type { PrismaClient } from '@prisma/client';

export const costStream = (purpose: string, channel: string) =>
  `cost:${purpose}:${channel}`;

/**
 * J174: only the latest decision in force at `now` counts. A revocation, an
 * expired successor or a row no decision created all answer false, so a
 * superseded approval never comes back.
 */
export async function costApprovalInForce(
  prisma: Pick<
    PrismaClient,
    'alumni_governed_policy_receipts' | 'alumni_cost_owner_approvals'
  >,
  scope: { tenant_id: string; organization_id: string },
  purpose: string,
  channel: string,
  now: Date,
): Promise<boolean> {
  const decision = await prisma.alumni_governed_policy_receipts.findFirst({
    where: {
      tenant_id: scope.tenant_id,
      organization_id: scope.organization_id,
      stream: costStream(purpose, channel),
      operation: { in: ['COST_APPROVE', 'COST_REVOKE'] },
      payload: { path: ['effectiveFrom'], lte: now.toISOString() },
    },
    orderBy: { version_no: 'desc' },
  });
  if (decision?.operation !== 'COST_APPROVE' || !decision.target_id)
    return false;
  const approval = await prisma.alumni_cost_owner_approvals.findFirst({
    where: {
      id: decision.target_id,
      tenant_id: scope.tenant_id,
      organization_id: scope.organization_id,
      purpose,
      channel,
      revoked_at: null,
      approved_at: { lte: now },
      OR: [{ expires_at: null }, { expires_at: { gt: now } }],
    },
    select: { id: true },
  });
  return approval !== null;
}
