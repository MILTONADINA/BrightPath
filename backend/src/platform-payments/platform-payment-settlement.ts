import type {
  PlatformPaymentRecord,
  PlatformSettlementPort,
  PlatformSettlementState,
} from './platform-payment-contract';

/** Until a binding is wired, a paid row is reported unsettled. */
export const UNBOUND_SETTLEMENT: PlatformSettlementPort = {
  settle: () => Promise.resolve('unsettled'),
};

/**
 * Ask for settlement on every read of a paid row (Feature 93 S-1, S-2). The
 * journal already holds the money, so a settlement that fails is reported and
 * tried again on the next read, never thrown over the paid row.
 */
export async function settlePaid(
  port: PlatformSettlementPort,
  row: PlatformPaymentRecord,
): Promise<PlatformPaymentRecord> {
  if (row.status !== 'paid') return row;
  const { tenantId, schoolId, paymentId } = row.expected;
  let settlement: PlatformSettlementState;
  try {
    settlement = await port.settle({ tenantId, schoolId, paymentId });
  } catch {
    settlement = 'unsettled';
  }
  return { ...row, settlement };
}
