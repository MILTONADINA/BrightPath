import { setLockedInvoiceStatusFromCurrentPaid } from './credit-invoice';
import {
  applyRefundToLedger,
  reverseInvoiceCreditForRefund,
  reverseLockedInvoiceCreditForRefund,
} from './refund-invoice-reversal.helper';

jest.mock('./credit-invoice', () => ({
  setLockedInvoiceStatusFromCurrentPaid: jest.fn(),
}));
jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
}));

const recomputeStatus =
  setLockedInvoiceStatusFromCurrentPaid as jest.MockedFunction<
    typeof setLockedInvoiceStatusFromCurrentPaid
  >;

const makeTx = () => ({
  invoices: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
  payments: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
});

describe('refund-invoice-reversal.helper', () => {
  let tx: ReturnType<typeof makeTx>;
  // Rebuilt per test on purpose: a persistent $transaction implementation would
  // hand the PREVIOUS test's tx to the next one (clearAllMocks clears calls,
  // not implementations).
  let prisma: { $transaction: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    tx = makeTx();
    prisma = { $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)) };
    recomputeStatus.mockResolvedValue('partial');
  });

  describe('reverseInvoiceCreditForRefund', () => {
    it('decrements the tenant-scoped invoice by an exact fixed-2 refund and recomputes status', async () => {
      await expect(
        reverseInvoiceCreditForRefund(tx as never, 'tenant-1', 'inv-1', '8.01'),
      ).resolves.toBe(true);

      // tenant_id is the ONLY isolation on the backend Prisma path (service_role
      // bypasses RLS), and the `gte` guard is what keeps amount_paid from
      // underflowing when the same refund is reversed twice.
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'inv-1',
          tenant_id: 'tenant-1',
          amount_paid: { gte: '8.01' },
        },
        data: { amount_paid: { decrement: '8.01' } },
      });
      expect(recomputeStatus).toHaveBeenCalledWith(tx, 'tenant-1', 'inv-1');
    });

    it('does not recompute invoice status when the conditional decrement matched no row', async () => {
      // Either a replayed reversal (paid < refund) or a foreign-tenant invoice
      // id: no row moved, so the status must not be recomputed either.
      tx.invoices.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        reverseInvoiceCreditForRefund(tx as never, 'tenant-1', 'inv-1', 40),
      ).resolves.toBe(false);
      expect(recomputeStatus).not.toHaveBeenCalled();
    });

    const guardCases: Array<
      [string, string | null | undefined, string | number]
    > = [
      ['a null invoice id', null, 10],
      ['an undefined invoice id', undefined, 10],
      ['an empty invoice id', '', 10],
      ['a zero refund', 'inv-1', 0],
      ['a negative refund', 'inv-1', -5],
      ['a NaN refund', 'inv-1', Number.NaN],
      ['a sub-cent refund', 'inv-1', '8.006'],
    ];

    it.each(guardCases)(
      'writes nothing and reports no reversal for %s',
      async (_label, invoiceId, refundAmount) => {
        await expect(
          reverseInvoiceCreditForRefund(
            tx as never,
            'tenant-1',
            invoiceId,
            refundAmount,
          ),
        ).resolves.toBe(false);
        expect(tx.invoices.updateMany).not.toHaveBeenCalled();
        expect(recomputeStatus).not.toHaveBeenCalled();
      },
    );

    it('also rejects an inexact amount at the locked primitive boundary', async () => {
      await expect(
        reverseLockedInvoiceCreditForRefund(
          tx as never,
          'tenant-1',
          'inv-1',
          '8.001',
        ),
      ).resolves.toBe(false);
      expect(tx.invoices.updateMany).not.toHaveBeenCalled();
      expect(recomputeStatus).not.toHaveBeenCalled();
    });
  });

  describe('applyRefundToLedger', () => {
    it('flips a crediting payment to refunded and reverses the invoice in the SAME transaction', async () => {
      const before = Date.now();

      await expect(
        applyRefundToLedger(prisma as never, 'tenant-1', 'pay-1', 'inv-1', 25),
      ).resolves.toBe(true);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      const flip = tx.payments.updateMany.mock.calls[0][0];
      // Only a still-crediting payment may flip — that CAS is what stops a
      // replay (or Stripe's async charge.refunded webhook) double-debiting.
      expect(flip.where).toEqual({
        id: 'pay-1',
        tenant_id: 'tenant-1',
        status: { in: ['completed', 'paid'] },
      });
      expect(flip.data.status).toBe('refunded');
      expect(flip.data.updated_at.getTime()).toBeGreaterThanOrEqual(before);
      // Same tx object → one atomic unit with the payment flip.
      expect(tx.invoices.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'inv-1',
          tenant_id: 'tenant-1',
          amount_paid: { gte: '25.00' },
        },
        data: { amount_paid: { decrement: '25.00' } },
      });
      expect(recomputeStatus).toHaveBeenCalledWith(tx, 'tenant-1', 'inv-1');
    });

    it('returns false and leaves the invoice untouched when the payment is no longer crediting', async () => {
      tx.payments.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        applyRefundToLedger(prisma as never, 'tenant-1', 'pay-1', 'inv-1', 25),
      ).resolves.toBe(false);
      expect(tx.invoices.updateMany).not.toHaveBeenCalled();
      expect(recomputeStatus).not.toHaveBeenCalled();
    });

    it('flips a payment with no linked invoice without touching any invoice', async () => {
      await expect(
        applyRefundToLedger(prisma as never, 'tenant-1', 'pay-1', null, 25),
      ).resolves.toBe(true);

      expect(tx.payments.updateMany).toHaveBeenCalledTimes(1);
      expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('still reports the payment flip when the invoice reversal matched nothing (under-reverses, never double-debits)', async () => {
      tx.invoices.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        applyRefundToLedger(prisma as never, 'tenant-1', 'pay-1', 'inv-1', 25),
      ).resolves.toBe(true);
      expect(tx.payments.updateMany).toHaveBeenCalledTimes(1);
      expect(recomputeStatus).not.toHaveBeenCalled();
    });
  });
});
