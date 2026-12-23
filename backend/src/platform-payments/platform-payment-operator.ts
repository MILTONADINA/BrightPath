import type {
  PlatformPaymentLedger,
  PlatformPaymentProvider,
  PlatformPaymentQuotePort,
  PlatformPaymentRecord,
  PlatformPaymentScope,
} from './platform-payment-contract';
import { assertRecord, assertScope } from './platform-payment-scope';

export interface PlatformPaymentOperator {
  actorId: string;
  evidence: string;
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
  const row = await ledger.reserve(expected, provider.id, provider.merchant);
  assertRecord(scope, row, provider);
  await ledger.release(scope, 'cancelled', operator);
  return ledger.get(scope);
}
