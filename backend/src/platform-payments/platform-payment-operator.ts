import type {
  PlatformPaymentLedger,
  PlatformPaymentProvider,
  PlatformPaymentQuotePort,
  PlatformPaymentRecord,
  PlatformPaymentScope,
  PlatformSettlementPort,
} from './platform-payment-contract';
import { assertRecord, assertScope } from './platform-payment-scope';
import { settlePaid } from './platform-payment-settlement';

export interface PlatformPaymentOperator {
  actorId: string;
  evidence: string;
}

/**
 * The operator action for a stranded attempt. A bound request may have been
 * paid with nobody told, so the provider is asked first: a query that fails
 * refuses, what it answers is journalled, and the database refuses a release
 * once any money was reported.
 */
export async function retireUnanswered(
  ledger: PlatformPaymentLedger,
  provider: PlatformPaymentProvider,
  scope: PlatformPaymentScope,
  operator: PlatformPaymentOperator,
  settlement: PlatformSettlementPort,
): Promise<PlatformPaymentRecord> {
  const row = await ledger.get(scope);
  assertRecord(scope, row, provider);
  if (row.binding) {
    await ledger.append(
      scope,
      await provider.reconcile(row.expected, row.binding),
    );
    // Money found here is settled now; the release below is then refused.
    await settlePaid(settlement, await ledger.get(scope));
  }
  await ledger.release(scope, 'operator_no_intent', operator);
  return ledger.get(scope);
}

/**
 * Withdraw a reservation that was never claimed, so nothing was sent for it.
 * The database refuses it once claimed, or without actor and evidence.
 */
export async function cancelUnclaimed(
  ledger: PlatformPaymentLedger,
  quotes: PlatformPaymentQuotePort,
  provider: PlatformPaymentProvider,
  scope: PlatformPaymentScope,
  operator: PlatformPaymentOperator,
): Promise<PlatformPaymentRecord> {
  const expected = await quotes.load(scope);
  assertScope(scope, expected);
  // reserve refuses a record held under another provider or merchant.
  await ledger.reserve(expected, provider.id, provider.merchant);
  await ledger.release(scope, 'cancelled', operator);
  return ledger.get(scope);
}
