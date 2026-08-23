import { Prisma } from '@prisma/client';
import { applyPaymentUpdate } from './payment-recredit';

describe('overpayment ledger correction', () => {
  it('atomically reverses the invoice share and voids the originating surplus note', async () => {
    const payment: Record<string, any> = {
      id: 'pay-over',
      tenant_id: 'tenant-1',
      student_id: 'student-1',
      amount: 150,
      currency: 'KES',
      status: 'completed',
      invoice_id: 'invoice-1',
      metadata: {
        provider_reference: 'provider-1',
        invoice_allocations: [{ invoice_id: 'invoice-1', amount: 100 }],
        overpayment_allocation: {
          invoice_id: 'invoice-1',
          invoice_amount: 100,
          credit_note_id: 'credit-over',
          credit_note_amount: 50,
        },
      },
    };
    const invoice = { amount_paid: 100, total_amount: 100, status: 'paid' };
    const note = {
      id: 'credit-over',
      tenant_id: 'tenant-1',
      amount: 50,
      remaining_balance: 50,
      status: 'active',
      refund_id: null,
      deleted_at: null,
    };
    const tx: any = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: payment.id }]),
      payments: {
        findFirst: jest.fn().mockImplementation(async () => ({ ...payment })),
        update: jest.fn(async ({ data }: any) => {
          Object.assign(payment, data);
          return { ...payment };
        }),
      },
      refunds: { findFirst: jest.fn().mockResolvedValue(null) },
      invoices: {
        findFirst: jest
          .fn()
          .mockImplementation(async ({ where }: any) =>
            where.id === payment.invoice_id &&
            where.tenant_id === payment.tenant_id
              ? { ...invoice }
              : null,
          ),
        updateMany: jest.fn(async ({ where, data }: any) => {
          if (where.id !== 'invoice-1' || where.tenant_id !== 'tenant-1') {
            return { count: 0 };
          }
          // amount_paid is @db.Decimal: the reversal arrives as a Prisma.Decimal
          // and Postgres applies it as exact numeric arithmetic. Mirror that —
          // `+=` on a Decimal would string-concatenate ("100" + "-100").
          if (
            where.amount_paid?.gte !== undefined &&
            new Prisma.Decimal(invoice.amount_paid).lessThan(
              where.amount_paid.gte,
            )
          ) {
            return { count: 0 };
          }
          if (data.amount_paid?.increment !== undefined) {
            invoice.amount_paid = new Prisma.Decimal(invoice.amount_paid)
              .plus(data.amount_paid.increment)
              .toNumber();
          }
          if (data.status) invoice.status = data.status;
          return { count: 1 };
        }),
      },
      credit_notes: {
        updateMany: jest.fn(async ({ where, data }: any) => {
          if (
            where.id !== note.id ||
            where.tenant_id !== note.tenant_id ||
            where.amount !== note.amount ||
            where.remaining_balance !== note.remaining_balance ||
            where.status !== note.status ||
            where.refund_id !== null ||
            where.deleted_at !== null
          ) {
            return { count: 0 };
          }
          if (data.remaining_balance !== undefined) {
            note.remaining_balance = data.remaining_balance;
          }
          if (data.status) note.status = data.status;
          return { count: 1 };
        }),
      },
    };

    await expect(
      applyPaymentUpdate(tx, payment.tenant_id, payment.id, {
        status: 'failed',
      }),
    ).resolves.toMatchObject({ status: 'failed' });

    expect(invoice.amount_paid).toBe(0);
    expect(note).toMatchObject({ remaining_balance: 0, status: 'used' });
    expect(payment.metadata).toEqual({
      provider_reference: 'provider-1',
      invoice_allocations: [],
    });
  });
});
