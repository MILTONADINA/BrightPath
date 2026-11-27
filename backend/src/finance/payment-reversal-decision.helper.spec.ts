import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { decidePaymentReversal } from './payment-reversal-decision.helper';
import { planManualReversal } from './payment-reversal-core.helper';
import { reverseLockedInvoiceCreditForRefund } from './refund-invoice-reversal.helper';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./refund-invoice-reversal.helper', () => ({
  reverseLockedInvoiceCreditForRefund: jest.fn().mockResolvedValue(true),
}));
jest.mock('./payment-reversal-core.helper', () => ({
  assertNoAllocationLedger: jest.fn().mockResolvedValue(undefined),
  assertNoLiveRefunds: jest.fn().mockResolvedValue(undefined),
  lockReversalRow: jest.fn().mockResolvedValue(undefined),
  planManualReversal: jest.fn(),
}));

const D = (v: string) => new Prisma.Decimal(v);
const requested = {
  id: 'rv1',
  payment_id: 'p1',
  status: 'requested',
  requested_by: 'preparer',
  decided_by: null,
  amount: D('100.00'),
};

function harness(
  over: { reversal?: unknown; payment?: unknown; claimed?: number } = {},
) {
  const tx = {
    payment_reversals: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          over.reversal === undefined ? requested : over.reversal,
        ),
      updateMany: jest.fn().mockResolvedValue({ count: over.claimed ?? 1 }),
    },
    payments: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          over.payment === undefined ? { id: 'p1' } : over.payment,
        ),
    },
    payment_reversal_allocations: { create: jest.fn().mockResolvedValue({}) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { tx, prisma: prisma as never };
}
const args = (decision: 'applied' | 'rejected') => ({
  tenantId: 't1',
  id: 'rv1',
  deciderId: 'approver',
  decision,
  note: 'n',
});

describe('decidePaymentReversal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (planManualReversal as jest.Mock).mockReturnValue({
      invoiceId: 'inv1',
      amount: D('100.00'),
    });
    (reverseLockedInvoiceCreditForRefund as jest.Mock).mockResolvedValue(true);
  });

  it('404s an unknown reversal', async () => {
    const h = harness({ reversal: null });
    await expect(
      decidePaymentReversal(h.prisma, args('applied')),
    ).rejects.toThrow(NotFoundException);
  });

  it('the preparer cannot decide their own reversal (separation of duties)', async () => {
    const h = harness();
    await expect(
      decidePaymentReversal(h.prisma, {
        ...args('applied'),
        deciderId: 'preparer',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(h.tx.payment_reversals.updateMany).not.toHaveBeenCalled();
  });

  it('replays the stored outcome only for the same decision by the same decider; anything else is a conflict', async () => {
    const decided = { ...requested, status: 'applied', decided_by: 'approver' };
    const replay = await decidePaymentReversal(
      harness({ reversal: decided }).prisma,
      args('applied'),
    );
    expect(replay).toEqual({ row: decided, replayed: true });
    await expect(
      decidePaymentReversal(
        harness({ reversal: decided }).prisma,
        args('rejected'),
      ),
    ).rejects.toThrow("Cannot decide payment reversal with status 'applied'");
    await expect(
      decidePaymentReversal(
        harness({ reversal: { ...decided, decided_by: 'other' } }).prisma,
        args('applied'),
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('applying 404s when the payment is gone, and conflicts when its amount changed since the request', async () => {
    await expect(
      decidePaymentReversal(harness({ payment: null }).prisma, args('applied')),
    ).rejects.toThrow('Payment not found');
    (planManualReversal as jest.Mock).mockReturnValue({
      invoiceId: 'inv1',
      amount: D('99.99'),
    });
    const h = harness();
    await expect(
      decidePaymentReversal(h.prisma, args('applied')),
    ).rejects.toThrow('Payment amount changed');
    expect(h.tx.payment_reversals.updateMany).not.toHaveBeenCalled();
  });

  it('conflicts when another decider claimed the row first, before any money moves', async () => {
    const h = harness({ claimed: 0 });
    await expect(
      decidePaymentReversal(h.prisma, args('applied')),
    ).rejects.toThrow('decided concurrently');
    expect(reverseLockedInvoiceCreditForRefund).not.toHaveBeenCalled();
  });

  it('rolls back (throws) when the invoice paid total is below the reversal amount', async () => {
    (reverseLockedInvoiceCreditForRefund as jest.Mock).mockResolvedValue(false);
    const h = harness();
    await expect(
      decidePaymentReversal(h.prisma, args('applied')),
    ).rejects.toThrow('no reversal was applied');
    expect(h.tx.payment_reversal_allocations.create).not.toHaveBeenCalled();
    expect(h.tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('applying reverses the invoice credit, records the allocation and the audit row in one transaction', async () => {
    const h = harness();
    await expect(
      decidePaymentReversal(h.prisma, args('applied')),
    ).resolves.toMatchObject({ replayed: false });
    expect(reverseLockedInvoiceCreditForRefund).toHaveBeenCalledWith(
      h.tx,
      't1',
      'inv1',
      D('100.00'),
    );
    expect(
      h.tx.payment_reversal_allocations.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      reversal_id: 'rv1',
      invoice_id: 'inv1',
    });
    expect(h.tx.audit_logs.create.mock.calls[0][0].data.changes).toEqual({
      action: 'applied',
      previousStatus: 'requested',
    });
  });

  it('rejecting touches neither the payment nor the invoice, but still audits', async () => {
    const h = harness();
    await decidePaymentReversal(h.prisma, args('rejected'));
    expect(h.tx.payments.findFirst).not.toHaveBeenCalled();
    expect(reverseLockedInvoiceCreditForRefund).not.toHaveBeenCalled();
    expect(
      h.tx.payment_reversals.updateMany.mock.calls[0][0].data,
    ).toMatchObject({ status: 'rejected', decided_by: 'approver' });
    expect(h.tx.audit_logs.create.mock.calls[0][0].data.changes.action).toBe(
      'rejected',
    );
  });
});
