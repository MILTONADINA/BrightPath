import { Prisma } from '@prisma/client';
import { decidePendingRefund } from '../../finance/refund-decision.helper';
import { FinanceDisputeService } from '../finance-dispute.service';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import { loadLedgerSettlement } from './ledger-headroom.helper';
import { FinanceLedgerReversalService } from './ledger-reversal.service';
import {
  APPROVER,
  INVOICE_A,
  PREPARER,
  SETTLEMENT,
  TENANT,
  ledgerStore,
  scope,
} from './ledger.spec-helper';

jest.mock('../../finance/refund-row-lock.helper', () => ({
  lockRefundRow: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../finance/refund-relation-identity.helper', () => ({
  assertRefundRelationIdentity: jest.fn(),
}));
jest.mock('../../finance/refund-claim', () => ({
  claimPendingRefund: jest.fn(
    async (
      tx: { refunds: { rows: Array<Record<string, unknown>> } },
      id: string,
      _tenantId: string,
      data: Record<string, unknown>,
    ) => {
      const row = tx.refunds.rows.find(
        (r) => r.id === id && r.status === 'pending',
      );
      if (!row) throw new Error('refund changed');
      Object.assign(row, data);
      return row;
    },
  ),
}));

/**
 * Feature 19 row proof, US-19.9 (BP-PAYMENT-REFUND-001,
 * BP-PAYMENT-REVERSAL-001, BP-PAYMENT-DISPUTE-001): refunds, reversals and
 * disputes draw on ONE refundable headroom and never rewrite settlement
 * truth. A requester cannot approve their own refund; a stale approval (the
 * source consumed by other returns, or a linked settlement no longer
 * conclusive) is refused before any state change; an open dispute reduces
 * reversible headroom and leaves the settlement and payment rows byte-for-byte
 * unchanged. Real refund-decision, reversal, dispute and allocation services
 * on the serialised in-memory ledger store.
 */
const PAYMENT = '90909090-9090-4090-8090-909090909090';
const REFUND = '91919191-9191-4191-8191-919191919191';
const intent = (n: number) =>
  `19991999-1999-4199-8199-${String(n).padStart(12, '0')}`;
const dec = (v: string) => new Prisma.Decimal(v);

async function settledSource() {
  const store = ledgerStore();
  store.seedPayment({ id: PAYMENT, amount: '500.00' });
  store.seedSettlement({ amount: '500.00', source_payment_id: PAYMENT });
  store.seedInvoice({ id: INVOICE_A, total: '1000.00' });
  await new FinanceLedgerAllocationService(store.prisma as never).allocate(
    SETTLEMENT,
    TENANT,
    scope,
    PREPARER,
    {
      intent_id: intent(100),
      currency: 'KES',
      lines: [{ obligation_id: INVOICE_A, amount: '100.00' }],
    } as never,
  );
  return {
    store,
    settlementBefore: { ...store.tx.collection_settlements.rows[0] },
    paymentBefore: { ...store.payments[0] },
    reversals: new FinanceLedgerReversalService(store.prisma as never),
    disputes: new FinanceDisputeService(store.prisma as never),
  };
}

function seedPendingRefund(
  store: ReturnType<typeof ledgerStore>,
  amount: string,
  requestedBy = PREPARER,
  id = REFUND,
) {
  store.tx.refunds.rows.push({
    id,
    tenant_id: TENANT,
    payment_id: PAYMENT,
    student_id: store.payments[0].student_id,
    amount: dec(amount),
    currency: 'KES',
    status: 'pending',
    reason: 'Overpayment',
    requested_by: requestedBy,
    deleted_at: null,
  });
}

const approveRefund = (
  store: ReturnType<typeof ledgerStore>,
  approver = APPROVER,
  id = REFUND,
) =>
  decidePendingRefund(store.prisma as never, {
    id,
    tenantId: TENANT,
    approverId: approver,
    status: 'approved',
  });

const reversal = (n: number, amount: string, unwind?: string) =>
  ({
    intent_id: intent(n),
    settlement_id: SETTLEMENT,
    amount,
    currency: 'KES',
    reason: 'Bank recalled part of the deposit',
    ...(unwind
      ? { unwind: [{ obligation_id: INVOICE_A, amount: unwind }] }
      : {}),
  }) as never;

const dispute = (n: number, amount: string) =>
  ({
    intent_id: intent(n),
    payment_id: PAYMENT,
    amount,
    currency: 'KES',
    reason: 'Payer disputes the charge',
  }) as never;

describe('US-19.9 BP-PAYMENT-REFUND-001 refund approval conserves one headroom', () => {
  it('US-19.9 BP-PAYMENT-REFUND-001 the requester of a refund can never approve it', async () => {
    const { store } = await settledSource();
    const settlementBefore = { ...store.tx.collection_settlements.rows[0] };
    seedPendingRefund(store, '100.00', PREPARER);
    await expect(approveRefund(store, PREPARER)).rejects.toMatchObject({
      code: 'FINANCE.SEPARATION_OF_DUTIES',
    });
    expect(store.tx.refunds.rows[0].status).toBe('pending');
    expect(store.tx.collection_settlements.rows[0]).toEqual(settlementBefore);
  });

  it('US-19.9 BP-PAYMENT-REFUND-001 a stale approval is refused when allocations and returns consumed the refundable value', async () => {
    const { store, settlementBefore, paymentBefore } = await settledSource();
    seedPendingRefund(store, '400.01');
    await expect(approveRefund(store)).rejects.toMatchObject({
      response: { code: 'FINANCE.REFUND.APPROVAL_STALE' },
    });
    // Refusal changes nothing: the refund stays pending, the source is intact.
    expect(store.tx.refunds.rows[0].status).toBe('pending');
    expect(store.tx.collection_settlements.rows[0]).toEqual(settlementBefore);
    expect(store.payments[0]).toEqual(paymentBefore);
  });

  it('US-19.9 BP-PAYMENT-REFUND-001 an approval against a settlement that is no longer conclusive is stale', async () => {
    const { store } = await settledSource();
    seedPendingRefund(store, '100.00');
    store.tx.collection_settlements.rows[0].state = 'indeterminate';
    await expect(approveRefund(store)).rejects.toMatchObject({
      response: { code: 'FINANCE.REFUND.APPROVAL_STALE' },
    });
    expect(store.tx.refunds.rows[0].status).toBe('pending');
  });
});

describe('US-19.9 BP-PAYMENT-REVERSAL-001 and BP-PAYMENT-DISPUTE-001 never rewrite settlement truth', () => {
  it('US-19.9 BP-PAYMENT-DISPUTE-001 an open dispute reserves source value so the reversal beyond the remaining headroom is refused, with the settlement and payment untouched', async () => {
    const { store, reversals, disputes, settlementBefore, paymentBefore } =
      await settledSource();
    await disputes.open(TENANT, scope, PREPARER, dispute(1, '300.00'));
    // 500 source − 100 allocated − 300 disputed: 200.01 (even unwound) is too much.
    await expect(
      reversals.request(
        TENANT,
        scope,
        PREPARER,
        reversal(2, '200.01', '100.00'),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
    await expect(
      reversals.request(TENANT, scope, PREPARER, reversal(3, '100.00')),
    ).resolves.toMatchObject({ status: 'requested' });
    expect(store.tx.collection_settlements.rows[0]).toEqual(settlementBefore);
    expect(store.payments[0]).toEqual(paymentBefore);
    expect(store.tx.payments.update).not.toHaveBeenCalled();
    expect(store.tx.payments.updateMany).not.toHaveBeenCalled();
  });

  it('US-19.9 BP-PAYMENT-REFUND-001 refund, dispute and settlement view together conserve the captured amount', async () => {
    const { store, disputes } = await settledSource();
    seedPendingRefund(store, '300.00');
    await expect(approveRefund(store)).resolves.toMatchObject({
      status: 'approved',
    });
    await disputes.open(TENANT, scope, PREPARER, dispute(4, '100.00'));
    const view = await loadLedgerSettlement(store.tx as never, {
      tenantId: TENANT,
      settlementId: SETTLEMENT,
      scope,
    });
    // 500 captured = 100 allocated + 300 refunded + 100 disputed, exactly.
    expect(view.unallocated.toFixed(2)).toBe('0.00');
    expect(store.tx.collection_settlements.rows[0].amount).toEqual(
      dec('500.00'),
    );
  });
});
