import { Prisma } from '@prisma/client';
import { decidePendingRefund } from '../../finance/refund-decision.helper';
import { FinanceDisputeService } from '../finance-dispute.service';
import { ProviderAdmissionService } from '../provider/provider-admission.service';
import type { ProviderOperationAdmission } from '../provider/provider-admission.register';
import {
  dispatchProviderRefund,
  requireProviderRefundAdmission,
} from '../provider/provider-refund.helper';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import { FinanceLedgerCreditService } from './ledger-credit.service';
import { loadLedgerSettlement } from './ledger-headroom.helper';
import { FinanceLedgerReversalService } from './ledger-reversal.service';
import {
  APPROVER,
  INVOICE_A,
  PREPARER,
  SCHOOL,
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
 * US-19.9 (BP-PAYMENT-REFUND-001, BP-PAYMENT-REVERSAL-001,
 * BP-PAYMENT-DISPUTE-001): a refund, a credit, a reversal and a dispute racing
 * on one settled source never exceed its remaining headroom; a dispute
 * reserves value and never edits the settlement; a provider refund timeout
 * stays indeterminate; the original receipt stays attributable
 * (BP-PAYMENT-REFUND-AC-001, BP-BLUEPRINT-0269-R01-AC-001,
 * BP-PAYMENT-REVERSAL-AC-001).
 */
const PAYMENT = '90909090-9090-4090-8090-909090909090';
const REFUND = '91919191-9191-4191-8191-919191919191';
const intent = (n: number) =>
  `19091909-1909-4190-8190-${String(n).padStart(12, '0')}`;
const dec = (v: string) => new Prisma.Decimal(v);

/** One settled source: payment 500.00 KES, its ledger settlement, 100.00 allocated. */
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
  const settlementBefore = { ...store.tx.collection_settlements.rows[0] };
  const paymentBefore = { ...store.payments[0] };
  return {
    store,
    settlementBefore,
    paymentBefore,
    reversals: new FinanceLedgerReversalService(store.prisma as never),
    credits: new FinanceLedgerCreditService(store.prisma as never),
    disputes: new FinanceDisputeService(store.prisma as never),
  };
}

function seedPendingRefund(
  store: ReturnType<typeof ledgerStore>,
  amount: string,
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
    requested_by: PREPARER,
    deleted_at: null,
  });
}

const approveRefund = (store: ReturnType<typeof ledgerStore>, id = REFUND) =>
  decidePendingRefund(store.prisma as never, {
    id,
    tenantId: TENANT,
    approverId: APPROVER,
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

/** Everything committed or reserved against the settled source. */
function committed(store: ReturnType<typeof ledgerStore>) {
  const sum = (
    rows: Array<Record<string, unknown>>,
    keep: (r: Record<string, unknown>) => boolean,
  ) =>
    rows
      .filter(keep)
      .reduce((acc, r) => acc.plus(r.amount as Prisma.Decimal), dec('0'));
  const allocated = sum(
    store.tx.ledger_allocations.rows,
    (r) => r.kind === 'allocate',
  ).minus(sum(store.tx.ledger_allocations.rows, (r) => r.kind === 'unwind'));
  const returns = sum(
    store.tx.ledger_adjustments.rows,
    (r) =>
      (r.kind === 'refund' || r.kind === 'reversal') &&
      (r.status === 'requested' || r.status === 'applied'),
  );
  const refunds = sum(store.tx.refunds.rows, (r) =>
    ['pending', 'approved', 'processed', 'completed'].includes(
      String(r.status),
    ),
  );
  const disputes = sum(store.tx.finance_payment_disputes.rows, (r) =>
    ['open', 'upheld'].includes(String(r.status)),
  );
  return allocated.plus(returns).plus(refunds).plus(disputes);
}

describe('US-19.9 refund, credit, reversal and dispute race on one settled source', () => {
  it('no transition exceeds the remaining headroom', async () => {
    const { store, reversals, credits, disputes } = await settledSource();
    seedPendingRefund(store, '200.00');
    const results = await Promise.allSettled([
      reversals.request(TENANT, scope, PREPARER, reversal(1, '150.00')),
      disputes.open(TENANT, scope, PREPARER, dispute(2, '150.00')),
      credits.request(TENANT, scope, PREPARER, {
        intent_id: intent(3),
        obligation_id: INVOICE_A,
        amount: '150.00',
        currency: 'KES',
        reason: 'Fee correction',
      } as never),
      approveRefund(store),
    ]);
    // Settlement 500: allocated 100 + pending refund 200 leave 200; the
    // reversal takes 150, so the dispute finds only 50 and is refused.
    expect(results[0].status).toBe('fulfilled');
    expect(results[1]).toMatchObject({
      status: 'rejected',
      reason: { code: 'FINANCE.HEADROOM.EXCEEDED' },
    });
    // A credit consumes obligation headroom, never settlement headroom.
    expect(results[2].status).toBe('fulfilled');
    // The refund still fits once it does not reserve against itself.
    expect(results[3]).toMatchObject({
      status: 'fulfilled',
      value: { status: 'approved' },
    });
    expect(committed(store).lte(dec('500.00'))).toBe(true);
    const view = await loadLedgerSettlement(store.tx as never, {
      tenantId: TENANT,
      settlementId: SETTLEMENT,
      scope,
    });
    expect(view.unallocated.toFixed(2)).toBe('50.00');
  });

  it('a reversal and a refund approval racing for the last value: only one wins', async () => {
    const { store, reversals } = await settledSource();
    // A legacy request recorded before the ledger allocation existed.
    seedPendingRefund(store, '400.00');
    const results = await Promise.allSettled([
      reversals.request(TENANT, scope, PREPARER, reversal(4, '100.00')),
      approveRefund(store),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(committed(store).lte(dec('500.00'))).toBe(true);
  });

  it('a stale approval is refused when the source is no longer conclusive', async () => {
    const { store } = await settledSource();
    seedPendingRefund(store, '100.00');
    store.tx.collection_settlements.rows[0].state = 'indeterminate';
    await expect(approveRefund(store)).rejects.toMatchObject({
      response: { code: 'FINANCE.REFUND.APPROVAL_STALE' },
    });
    expect(store.tx.refunds.rows[0].status).toBe('pending');
  });

  it('a stale approval is refused when allocations consumed the refundable value', async () => {
    const { store } = await settledSource();
    seedPendingRefund(store, '400.01');
    await expect(approveRefund(store)).rejects.toMatchObject({
      response: { code: 'FINANCE.REFUND.APPROVAL_STALE' },
    });
  });
});

describe('US-19.9 a dispute reserves value and never edits settlement truth', () => {
  it('an open dispute reduces reversal headroom and leaves the settlement and payment rows unedited', async () => {
    const { store, reversals, disputes, settlementBefore, paymentBefore } =
      await settledSource();
    const opened = await disputes.open(
      TENANT,
      scope,
      PREPARER,
      dispute(5, '300.00'),
    );
    expect(opened).toMatchObject({ status: 'open', payment_id: PAYMENT });
    // Settlement 500 − open dispute 300 leaves 200 reversible in total, even
    // with the 100 allocation explicitly unwound.
    await expect(
      reversals.request(
        TENANT,
        scope,
        PREPARER,
        reversal(6, '200.01', '100.00'),
      ),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
    // Without an unwind, only the 100 neither allocated nor disputed is free.
    await expect(
      reversals.request(TENANT, scope, PREPARER, reversal(11, '100.01')),
    ).rejects.toMatchObject({ code: 'FINANCE.REVERSAL.UNWIND_REQUIRED' });
    await expect(
      reversals.request(TENANT, scope, PREPARER, reversal(7, '100.00')),
    ).resolves.toMatchObject({ status: 'requested' });
    expect(store.tx.collection_settlements.rows[0]).toEqual(settlementBefore);
    expect(store.payments[0]).toEqual(paymentBefore);
    expect(store.tx.payments.update).not.toHaveBeenCalled();
    expect(store.tx.payments.updateMany).not.toHaveBeenCalled();
  });

  it('a dispute is bounded by the linked settlement after allocation and reversal', async () => {
    const { reversals, disputes } = await settledSource();
    await reversals.request(TENANT, scope, PREPARER, reversal(8, '250.00'));
    await expect(
      disputes.open(TENANT, scope, PREPARER, dispute(9, '150.01')),
    ).rejects.toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
  });
});

describe('US-19.9 provider refund ambiguity and receipt attribution', () => {
  const admission: ProviderOperationAdmission = {
    catalogue_operation_id: 'refund-op',
    kind: 'refund',
    country: 'KE',
    currency: 'KES',
    product: 'sandbox-product',
    version: 'v1',
    merchant_account_ref: 'acct-1',
    mode: 'sandbox',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    adapter_id: 'sandbox',
    credential_custody_ref: 'custody-1',
    approval_ref: 'approval-1',
    runbook_ref: 'runbook-1',
    alert_ref: 'alert-1',
    disabled: false,
  };

  it('a provider refund timeout stays indeterminate and changes no ledger or receipt row', async () => {
    const { store, settlementBefore, paymentBefore } = await settledSource();
    const initiate = jest.fn().mockRejectedValue(new Error('ETIMEDOUT'));
    const service = new ProviderAdmissionService(
      {
        resolve: () => ({ adapter_id: 'sandbox', mode: 'sandbox', initiate }),
      } as never,
      [admission],
      () => true,
    );
    const admitted = requireProviderRefundAdmission(service, 'refund-op');
    const outcome = await dispatchProviderRefund(admitted, {
      effect_id: 'effect-1',
      amount: '50.00',
      currency: 'KES',
    });
    expect(outcome.state).toBe('indeterminate');
    expect(
      store.tx.ledger_adjustments.rows.filter((r) => r.kind === 'refund'),
    ).toHaveLength(0);
    expect(store.tx.collection_settlements.rows[0]).toEqual(settlementBefore);
    expect(store.payments[0]).toEqual(paymentBefore);
  });

  it('every return stays attributable to the original receipt', async () => {
    const { store, reversals } = await settledSource();
    seedPendingRefund(store, '100.00');
    await approveRefund(store);
    const rev = await reversals.request(
      TENANT,
      scope,
      PREPARER,
      reversal(10, '50.00'),
    );
    const reversalRow = store.tx.ledger_adjustments.rows.find(
      (r) => r.id === rev.id,
    );
    expect(reversalRow).toMatchObject({ settlement_id: SETTLEMENT });
    expect(store.tx.refunds.rows[0]).toMatchObject({
      payment_id: PAYMENT,
      status: 'approved',
    });
    expect(store.tx.collection_settlements.rows[0]).toMatchObject({
      id: SETTLEMENT,
      source_payment_id: PAYMENT,
      amount: dec('500.00'),
    });
  });
});

describe('BP-PAYMENT-REFUND-001 BP-PAYMENT-REVERSAL-001 BP-PAYMENT-DISPUTE-001 US-19.9 refund, reverse and dispute without rewriting settlement truth', () => {
  it('BP-PAYMENT-REFUND-001 BP-PAYMENT-REVERSAL-001 BP-PAYMENT-DISPUTE-001 US-19.9 an approved refund and an open dispute together fill the one source exactly, so a further reversal, dispute or refund of one cent is refused and the payment and settlement stay unedited', async () => {
    const { store, reversals, disputes, settlementBefore, paymentBefore } =
      await settledSource();
    seedPendingRefund(store, '300.00');
    await expect(approveRefund(store)).resolves.toMatchObject({
      status: 'approved',
    });
    await disputes.open(TENANT, scope, PREPARER, dispute(71, '100.00'));
    expect(committed(store).toFixed(2)).toBe('500.00');
    // Source: 500 captured = 100 allocated + 300 refund + 100 disputed.
    await expect(
      reversals.request(TENANT, scope, PREPARER, reversal(72, '0.01')),
    ).rejects.toBeDefined();
    await expect(
      disputes.open(TENANT, scope, PREPARER, dispute(73, '0.01')),
    ).rejects.toBeDefined();
    const extra = '92929292-9292-4292-8292-929292929292';
    seedPendingRefund(store, '0.01', extra);
    await expect(approveRefund(store, extra)).rejects.toMatchObject({
      response: { code: 'FINANCE.REFUND.APPROVAL_STALE' },
    });
    // The refused pending refund of 0.01 is the only thing beyond the source.
    expect(committed(store).minus(dec('0.01')).toFixed(2)).toBe('500.00');
    expect(
      store.tx.ledger_adjustments.rows.filter((r) => r.kind === 'reversal'),
    ).toHaveLength(0);
    expect(store.tx.collection_settlements.rows[0]).toEqual(settlementBefore);
    expect(store.payments[0]).toEqual(paymentBefore);
  });
});
