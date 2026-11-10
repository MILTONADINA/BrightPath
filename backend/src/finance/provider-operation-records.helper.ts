import type { Prisma } from '@prisma/client';
import type { EffectRow, IntentRow } from './provider-operation-store.helper';

/**
 * Feature 75 mandate and payout records mirror their intent's state. They are
 * created in the same transaction as the intent marker and carry the effect
 * id, integer minor units and the explicit currency (FR-013).
 */
export async function insertOperationRecord(
  tx: Prisma.TransactionClient,
  intent: IntentRow,
  effect: EffectRow,
): Promise<void> {
  if (intent.amount_minor === null || intent.currency === null) return;
  const base = {
    tenant_id: intent.tenant_id,
    organization_id: intent.organization_id,
    intent_ref: intent.id,
    operation_effect_id: effect.id,
    amount_minor: intent.amount_minor,
    currency: intent.currency,
    status: intent.state,
  };
  if (intent.operation === 'MANDATE' && intent.payer_id) {
    await tx.mandates.create({ data: { ...base, payer_id: intent.payer_id } });
  } else if (intent.operation === 'PAYOUT' && intent.recipient_ref) {
    await tx.payouts.create({
      data: { ...base, recipient_ref: intent.recipient_ref },
    });
  }
}

export async function recordOperationRecordStatus(
  tx: Prisma.TransactionClient,
  intent: IntentRow,
): Promise<void> {
  const where = {
    tenant_id: intent.tenant_id,
    organization_id: intent.organization_id,
    intent_ref: intent.id,
  };
  const data = { status: intent.state, updated_at: new Date() };
  if (intent.operation === 'MANDATE') {
    await tx.mandates.updateMany({ where, data });
  } else if (intent.operation === 'PAYOUT') {
    await tx.payouts.updateMany({ where, data });
  }
}
