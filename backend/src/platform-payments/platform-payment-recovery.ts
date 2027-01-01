import type {
  PlatformPaymentHint,
  PlatformPaymentLedger,
  PlatformPaymentProvider,
  PlatformPaymentRecord,
  PlatformPaymentRuntime,
  PlatformPaymentScope,
} from './platform-payment-contract';
import { assertNotStranded } from './platform-payment-failure';

/**
 * A claim younger than this may belong to a request still on its way to send:
 * each provider read before the dispatch is limited to 15 seconds.
 */
const CLAIM_IN_FLIGHT_MS = 60_000;

/** Reconcile an attempt that has no provider reference yet. */
export async function reconcileUnbound(
  runtime: PlatformPaymentRuntime,
  ledger: PlatformPaymentLedger,
  provider: PlatformPaymentProvider,
  scope: PlatformPaymentScope,
  row: PlatformPaymentRecord,
): Promise<PlatformPaymentRecord> {
  if (row.released) return row;
  // The ledger decides again inside its own transaction: this read is old.
  if (row.status === 'pending' && row.claimed && !row.dispatchedAt) {
    const age = runtime.now().getTime() - Date.parse(String(row.claimedAt));
    return age < CLAIM_IN_FLIGHT_MS ? row : ledger.releaseUndispatched(scope);
  }
  assertNotStranded(row, runtime.now());
  const recovered = await provider.recover?.(row.expected);
  if (!recovered) return row;
  await ledger.bind(scope, recovered, 'initiation');
  return ledger.get(scope);
}

/**
 * A success signed for a given-up attempt that never bound is journalled and
 * held for an operator: the money is at the provider, so it is never dropped.
 */
export async function holdLateSuccess(
  ledger: PlatformPaymentLedger,
  provider: PlatformPaymentProvider,
  row: PlatformPaymentRecord,
  hint: PlatformPaymentHint,
) {
  const observation = await provider.reconcile(row.expected, {
    providerRef: hint.providerRef,
    merchantRequestId: hint.merchantRequestId,
  });
  if (observation.status === 'paid' || observation.mismatch)
    await ledger.append(row.expected, {
      ...observation,
      ...(observation.status === 'paid'
        ? { status: 'indeterminate', reportedStatus: 'paid' }
        : {}),
      eventId: hint.eventId,
      fingerprint: hint.fingerprint,
    });
  return ledger.get(row.expected);
}
