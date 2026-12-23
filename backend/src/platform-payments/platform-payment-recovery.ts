import type {
  PlatformPaymentLedger,
  PlatformPaymentProvider,
  PlatformPaymentRecord,
  PlatformPaymentRuntime,
  PlatformPaymentScope,
} from './platform-payment-contract';
import { assertNotStranded } from './platform-payment-failure';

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
  if (row.status === 'pending' && row.claimed && !row.dispatchedAt)
    return ledger.releaseUndispatched(scope);
  assertNotStranded(row, runtime.now());
  const recovered = await provider.recover?.(row.expected);
  if (!recovered) return row;
  await ledger.bind(scope, recovered, 'initiation');
  return ledger.get(scope);
}
