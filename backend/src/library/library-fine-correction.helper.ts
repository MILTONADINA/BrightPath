import type { Prisma } from '@prisma/client';

/**
 * BP-LIBRARY-FINE-APPEAL-001 (US-23.8 / FR-014): a reversed appeal APPENDS a
 * compensating exact-money fact against the fine's obligation. The original
 * obligation row is never edited or deleted; the correction is the negative of
 * its integer minor units in the same currency, one per appeal (unique), so
 * obligation plus corrections nets to what is still owed. An upheld appeal
 * appends nothing. A fine with no obligation fact has nothing to compensate.
 */
export async function appendFineReversalCorrection(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    organizationId: string;
    fineId: string;
    appealId: string;
    reason: string;
    actorUserId: string;
  },
): Promise<void> {
  const obligation = await tx.library_fine_obligations.findFirst({
    where: { tenant_id: args.tenantId, fine_id: args.fineId },
  });
  if (!obligation) return;
  await tx.library_fine_obligation_corrections.create({
    data: {
      tenant_id: args.tenantId,
      organization_id: args.organizationId,
      fine_id: args.fineId,
      obligation_id: obligation.id,
      appeal_id: args.appealId,
      kind: 'reversal',
      amount_minor: -obligation.amount_minor,
      currency: obligation.currency,
      reason: args.reason,
      created_by: args.actorUserId,
    },
  });
}
