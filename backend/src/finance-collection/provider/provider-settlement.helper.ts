import { Prisma } from '@prisma/client';
import { writeProviderAudit } from './provider-audit.helper';

type Tx = Prisma.TransactionClient;

export interface SettlementEvidence {
  id: string;
  tenant_id: string;
  organization_id: string;
  provider_intent_id: string | null;
  provider_account_ref: string;
  verification: string;
  kind: string;
  reported_amount: Prisma.Decimal | null;
  reported_currency: string | null;
}

export interface SettlementIntent {
  id: string;
  tenant_id: string;
  organization_id: string;
  provider_account_ref: string;
  state: string;
  reserved_amount: Prisma.Decimal;
  currency: string;
  evidence_conflict: string | null;
}

/**
 * FR-029 (BP-PAYMENT-SETTLE-001): evidence is conclusive only when it was
 * authenticated (`verified`), reports success, belongs to the intent's own
 * account, tenant and school, and reports exactly the reserved amount in the
 * intent's currency. Initiation, acceptance, redirect, timeout and pending
 * status are never conclusive; they are not evidence rows of kind succeeded.
 */
export function isConclusiveSettlementEvidence(
  intent: SettlementIntent,
  evidence: SettlementEvidence,
): boolean {
  return (
    evidence.verification === 'verified' &&
    evidence.kind === 'succeeded' &&
    evidence.provider_intent_id === intent.id &&
    evidence.tenant_id === intent.tenant_id &&
    evidence.organization_id === intent.organization_id &&
    evidence.provider_account_ref === intent.provider_account_ref &&
    evidence.reported_currency === intent.currency &&
    evidence.reported_amount !== null &&
    new Prisma.Decimal(evidence.reported_amount).equals(intent.reserved_amount)
  );
}

/**
 * Create the one settlement fact of an intent from conclusive evidence, inside
 * the caller's transaction (which holds the tenant finance writer lock). The
 * intent moves `indeterminate` → `settled` by compare-and-set; an intent that
 * is already settled returns its existing fact (one per intent), and an
 * intent carrying a visible evidence conflict is never settled here.
 */
export async function recognizeSettlementInTx(
  tx: Tx,
  intent: SettlementIntent,
  evidence: SettlementEvidence,
) {
  const existing = await tx.provider_settlements.findFirst({
    where: {
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      provider_intent_id: intent.id,
    },
  });
  if (existing) return existing;
  if (
    intent.state !== 'indeterminate' ||
    intent.evidence_conflict !== null ||
    !isConclusiveSettlementEvidence(intent, evidence)
  ) {
    return null;
  }
  const moved = await tx.provider_intents.updateMany({
    where: {
      id: intent.id,
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      state: 'indeterminate',
      evidence_conflict: null,
    },
    data: {
      state: 'settled',
      version: { increment: 1 },
      updated_at: new Date(),
    },
  });
  if (moved.count !== 1) return null;
  const settlement = await tx.provider_settlements.create({
    data: {
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      provider_intent_id: intent.id,
      provider_account_ref: intent.provider_account_ref,
      amount: intent.reserved_amount,
      currency: intent.currency,
      evidence_id: evidence.id,
    },
  });
  await writeProviderAudit(tx, {
    tenantId: intent.tenant_id,
    organizationId: intent.organization_id,
    actorId: null,
    action: 'payment.intent.settled',
    resourceType: 'FinanceProviderIntent',
    resourceId: intent.id,
  });
  return settlement;
}
