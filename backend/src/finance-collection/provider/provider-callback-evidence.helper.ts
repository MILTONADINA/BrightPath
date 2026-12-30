import { Prisma } from '@prisma/client';
import type { ProviderEvidenceConflict } from './dto/finance-collection-provider.dto';
import type { VerifiedProviderEvent } from './provider-adapter.interface';
import type { ProviderOperationAdmission } from './provider-admission.register';
import { writeProviderAudit } from './provider-audit.helper';
import { recognizeSettlementInTx } from './provider-settlement.helper';

type Tx = Prisma.TransactionClient;

export type EvidenceVerification =
  'verified' | 'account_mismatch' | 'amount_mismatch' | 'unmatched_intent';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EXACT = /^(0|[1-9]\d{0,12})\.\d{2}$/;

interface IntentForEvidence {
  id: string;
  tenant_id: string;
  organization_id: string;
  provider_account_ref: string;
  state: string;
  reserved_amount: Prisma.Decimal;
  currency: string;
  evidence_conflict: string | null;
}

/** Classify authenticated evidence against the intent it names (if any). */
export function classifyEvidence(
  event: VerifiedProviderEvent,
  admission: ProviderOperationAdmission,
  intent: IntentForEvidence | null,
): EvidenceVerification {
  if (event.account_ref !== admission.merchant_account_ref)
    return 'account_mismatch';
  if (!intent) return 'unmatched_intent';
  if (event.status !== 'succeeded') return 'verified';
  const amountOk =
    event.amount !== null &&
    EXACT.test(event.amount) &&
    new Prisma.Decimal(event.amount).equals(intent.reserved_amount);
  return amountOk && event.currency === intent.currency
    ? 'verified'
    : 'amount_mismatch';
}

/** Find the intent an event names: same tenant, school, operation and account. */
export function findIntentForEvent(
  tx: Tx,
  admission: ProviderOperationAdmission,
  event: VerifiedProviderEvent,
) {
  if (!event.merchant_reference || !UUID.test(event.merchant_reference)) {
    return Promise.resolve(null);
  }
  return tx.provider_intents.findFirst({
    where: {
      tenant_id: admission.tenant_id,
      organization_id: admission.organization_id,
      catalogue_operation_id: admission.catalogue_operation_id,
      provider_account_ref: admission.merchant_account_ref,
      effect_id: event.merchant_reference,
    },
  });
}

/**
 * INV-MONEY-027 / IFE-11: a provider event id re-delivered with different
 * bytes disputes every intent either delivery names (the one the recorded
 * evidence attached to and the one the new bytes point at), scoped to the
 * admitted tenant and school. It never settles anything.
 */
export async function markReplayConflict(
  tx: Tx,
  admission: ProviderOperationAdmission,
  priorIntentId: string | null,
  intent: IntentForEvidence | null,
): Promise<void> {
  const ids = [...new Set([priorIntentId, intent?.id ?? null])].filter(
    (id): id is string => id !== null,
  );
  if (ids.length === 0) return;
  await tx.provider_intents.updateMany({
    where: {
      id: { in: ids },
      tenant_id: admission.tenant_id,
      organization_id: admission.organization_id,
    },
    data: {
      evidence_conflict: 'contradictory_evidence',
      version: { increment: 1 },
      updated_at: new Date(),
    },
  });
}

async function markConflict(
  tx: Tx,
  intent: IntentForEvidence,
  conflict: ProviderEvidenceConflict,
  reopen: boolean,
) {
  await tx.provider_intents.updateMany({
    where: {
      id: intent.id,
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
    },
    data: {
      evidence_conflict: conflict,
      ...(reopen ? { state: 'indeterminate' } : {}),
      version: { increment: 1 },
      updated_at: new Date(),
    },
  });
}

/**
 * Apply one recorded evidence row to its intent. Evidence alone is never
 * settlement: only conclusive evidence (and an activatable settle row) lets
 * the settlement helper create the fact. Contradictions keep a visible
 * dispute marker; a settled fact is never rewritten.
 */
export async function applyEvidence(
  tx: Tx,
  intent: IntentForEvidence | null,
  evidence: Parameters<typeof recognizeSettlementInTx>[2],
  verification: EvidenceVerification,
  status: VerifiedProviderEvent['status'],
  settleActive: boolean,
): Promise<void> {
  if (!intent) return;
  if (verification === 'account_mismatch') {
    return markConflict(tx, intent, 'wrong_account_evidence', false);
  }
  if (verification === 'amount_mismatch') {
    return markConflict(tx, intent, 'amount_or_currency_mismatch', false);
  }
  if (status === 'pending') return;
  if (status === 'succeeded') {
    if (intent.state === 'failed') {
      return markConflict(tx, intent, 'late_success_after_failure', true);
    }
    if (intent.state === 'reserved') {
      return markConflict(tx, intent, 'contradictory_evidence', false);
    }
    if (settleActive) await recognizeSettlementInTx(tx, intent, evidence);
    return;
  }
  // Authenticated failure.
  if (intent.state === 'settled') {
    return markConflict(tx, intent, 'contradictory_evidence', false);
  }
  const priorSuccess = await tx.provider_evidence.count({
    where: {
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      provider_intent_id: intent.id,
      kind: 'succeeded',
      id: { not: evidence.id },
    },
  });
  if (priorSuccess > 0) {
    return markConflict(tx, intent, 'contradictory_evidence', false);
  }
  const failed = await tx.provider_intents.updateMany({
    where: {
      id: intent.id,
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      state: 'indeterminate',
      evidence_conflict: null,
    },
    data: {
      state: 'failed',
      version: { increment: 1 },
      updated_at: new Date(),
    },
  });
  if (failed.count === 1) {
    await writeProviderAudit(tx, {
      tenantId: intent.tenant_id,
      organizationId: intent.organization_id,
      actorId: null,
      action: 'payment.intent.failed',
      resourceType: 'FinanceProviderIntent',
      resourceId: intent.id,
      reasonClass: 'provider_reported_failure',
    });
  }
}
