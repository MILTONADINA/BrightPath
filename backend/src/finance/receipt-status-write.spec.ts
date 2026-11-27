import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  isMoneyReceived,
  writeNonMoneyReceiptStatus,
} from './receipt-status-write';

const T = 'tenant-1';

type ExistingPayment = {
  amount: Prisma.Decimal | number | string | null;
  status: string;
  invoice_id: string | null;
  student_id: string;
  metadata: unknown;
  currency?: string | null;
};

const makeTx = (args: {
  existing: ExistingPayment;
  invoices?: Record<
    string,
    { amount_paid: number; total_amount: number } // justified: test ledger
  >;
  processedRefund?: unknown;
}) => {
  const present = args.invoices ?? {};
  const paid = Object.fromEntries(
    Object.entries(present).map(([id, row]) => [
      id,
      new Prisma.Decimal(row.amount_paid),
    ]),
  ) as Record<string, Prisma.Decimal>;
  return {
    $queryRaw: jest.fn((query: { strings?: string[] }) => {
      const sql = query.strings?.join('') ?? '';
      if (sql.includes('locked_payment AS MATERIALIZED')) {
        return Promise.resolve([{ payments: 1n }]);
      }
      if (sql.includes('locked_invoice AS MATERIALIZED')) {
        return Promise.resolve([{ invoices: 1n }]);
      }
      return Promise.resolve([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ]);
    }),
    payments: {
      findFirst: jest.fn().mockResolvedValue(args.existing),
      update: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ ...args.existing, ...data }),
        ),
    },
    refunds: {
      findFirst: jest.fn().mockResolvedValue(args.processedRefund ?? null),
    },
    payment_reversals: { findFirst: jest.fn().mockResolvedValue(null) },
    invoices: {
      findFirst: jest.fn(({ where }: { where: { id: string } }) => {
        const row = present[where.id];
        return Promise.resolve(
          row
            ? {
                amount_paid: paid[where.id],
                total_amount: new Prisma.Decimal(row.total_amount),
              }
            : null,
        );
      }),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: { id: string };
          data: { amount_paid?: { increment: Prisma.Decimal } };
        }) => {
          if (!present[where.id]) return Promise.resolve({ count: 0 });
          if (data.amount_paid?.increment !== undefined) {
            paid[where.id] = paid[where.id].plus(data.amount_paid.increment);
          }
          return Promise.resolve({ count: 1 });
        },
      ),
    },
  };
};

const incrementCalls = (updateMany: jest.Mock) =>
  updateMany.mock.calls
    .map(([arg]) => arg)
    .filter((arg) => arg.data?.amount_paid?.increment !== undefined);

const payment = (
  overrides: Partial<ExistingPayment> = {},
): ExistingPayment => ({
  amount: new Prisma.Decimal('250.00'),
  status: 'completed',
  invoice_id: 'inv-1',
  student_id: 'student-1',
  metadata: null,
  currency: 'KES',
  ...overrides,
});

describe('isMoneyReceived', () => {
  it('treats only completed/paid as money-received', () => {
    expect(isMoneyReceived('completed')).toBe(true);
    expect(isMoneyReceived('paid')).toBe(true);
    expect(isMoneyReceived('pending')).toBe(false);
    expect(isMoneyReceived('rejected')).toBe(false);
    expect(isMoneyReceived(null)).toBe(false);
  });
});

describe('writeNonMoneyReceiptStatus', () => {
  it('locks, re-reads, and exactly reverses a completed receipt', async () => {
    const existing = payment();
    const tx = makeTx({
      existing,
      invoices: { 'inv-1': { amount_paid: 250, total_amount: 250 } },
    });

    await expect(
      writeNonMoneyReceiptStatus(
        tx as never,
        T,
        'pay-1',
        'rejected',
        existing,
        { notes: 'chargeback' },
      ),
    ).resolves.toBe('rejected');

    expect(tx.$queryRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        strings: expect.arrayContaining([
          expect.stringContaining('locked_payment AS MATERIALIZED'),
        ]),
      }),
    );
    expect(tx.payments.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: 'pay-1',
        tenant_id: T,
        deleted_at: null,
      }),
      select: expect.objectContaining({
        amount: true,
        status: true,
        invoice_id: true,
        metadata: true,
      }),
    });
    expect(incrementCalls(tx.invoices.updateMany)[0]).toMatchObject({
      where: { id: 'inv-1', tenant_id: T },
      data: { amount_paid: { increment: new Prisma.Decimal('-250') } },
    });
    expect(tx.payments.update).toHaveBeenCalledWith({
      where: { id: 'pay-1', tenant_id: T },
      data: expect.objectContaining({
        status: 'rejected',
        notes: 'chargeback',
      }),
    });
  });

  it('reverses paid receipts too', async () => {
    const existing = payment({ status: 'paid', amount: '80.00' });
    const tx = makeTx({
      existing,
      invoices: { 'inv-1': { amount_paid: 80, total_amount: 100 } },
    });
    await writeNonMoneyReceiptStatus(
      tx as never,
      T,
      'pay-1',
      'failed',
      existing,
      {},
    );
    expect(incrementCalls(tx.invoices.updateMany)[0].data).toEqual({
      amount_paid: { increment: new Prisma.Decimal('-80') },
    });
  });

  it('rejects a stale caller after the locked re-read', async () => {
    const stale = payment({ status: 'completed' });
    const tx = makeTx({ existing: payment({ status: 'failed' }) });
    await expect(
      writeNonMoneyReceiptStatus(
        tx as never,
        T,
        'pay-1',
        'rejected',
        stale,
        {},
      ),
    ).rejects.toThrow(ConflictException);
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('updates a non-money status without touching invoice credit', async () => {
    const existing = payment({ status: 'verified' });
    const tx = makeTx({
      existing,
      invoices: { 'inv-1': { amount_paid: 0, total_amount: 250 } },
    });
    await writeNonMoneyReceiptStatus(
      tx as never,
      T,
      'pay-1',
      'rejected',
      existing,
      {},
    );
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    expect(tx.payments.update).toHaveBeenCalledTimes(1);
  });

  it('fails closed before any write after a processed partial refund', async () => {
    const existing = payment({
      metadata: { manual_refunded_amount: 40 },
    });
    const tx = makeTx({
      existing,
      processedRefund: { id: 'refund-1' },
      invoices: { 'inv-1': { amount_paid: 210, total_amount: 250 } },
    });

    await expect(
      writeNonMoneyReceiptStatus(
        tx as never,
        T,
        'pay-1',
        'rejected',
        existing,
        {},
      ),
    ).rejects.toThrow(BadRequestException);
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('fails closed on signed gateway refund metadata without a local row', async () => {
    const existing = payment({ metadata: { refunded_amount: '0.01' } });
    const tx = makeTx({ existing });
    tx.invoices.findFirst.mockResolvedValue({ id: 'inv-1' });
    await expect(
      writeNonMoneyReceiptStatus(
        tx as never,
        T,
        'pay-1',
        'rejected',
        existing,
        {},
      ),
    ).rejects.toThrow('cannot change after refund activity');
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('reverses every canonical allocation rather than only the scalar invoice', async () => {
    const existing = payment({
      amount: '100.00',
      invoice_id: 'inv-a',
      metadata: {
        invoice_allocations: [
          { invoice_id: 'inv-a', amount: 60 },
          { invoice_id: 'inv-b', amount: 40 },
        ],
      },
    });
    const tx = makeTx({
      existing,
      invoices: {
        'inv-a': { amount_paid: 60, total_amount: 60 },
        'inv-b': { amount_paid: 40, total_amount: 40 },
      },
    });
    await writeNonMoneyReceiptStatus(
      tx as never,
      T,
      'pay-1',
      'failed',
      existing,
      {},
    );
    expect(
      incrementCalls(tx.invoices.updateMany).map((call) => ({
        id: call.where.id,
        amount: call.data.amount_paid.increment.toFixed(2),
      })),
    ).toEqual([
      { id: 'inv-a', amount: '-60.00' },
      { id: 'inv-b', amount: '-40.00' },
    ]);
  });

  it('does not persist the status when the required reversal cannot land', async () => {
    const existing = payment();
    const tx = makeTx({ existing });
    tx.invoices.findFirst.mockResolvedValue({ id: 'inv-1' });
    await expect(
      writeNonMoneyReceiptStatus(
        tx as never,
        T,
        'pay-1',
        'failed',
        existing,
        {},
      ),
    ).rejects.toThrow('Invoice is terminal or unavailable');
    expect(tx.payments.update).not.toHaveBeenCalled();
  });
});
