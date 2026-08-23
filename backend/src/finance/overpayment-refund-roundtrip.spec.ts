import { Prisma } from '@prisma/client';
import { ReconciliationEngineService } from './reconciliation-engine.service';
import { reverseRefundAcrossAllocations } from './refund-allocation-reversal.helper';

describe('overpayment refund round trip', () => {
  it('fully refunds both the invoice credit and the originating surplus note', async () => {
    const payment: Record<string, any> = {
      id: 'pay-over',
      tenant_id: 'tenant-1',
      student_id: 'student-1',
      amount: 150,
      currency: 'KES',
      status: 'completed',
      invoice_id: null,
      deleted_at: null,
      metadata: null,
    };
    const invoice: Record<string, any> = {
      id: 'inv-1',
      tenant_id: 'tenant-1',
      student_id: 'student-1',
      total_amount: 100,
      amount_paid: 0,
      currency: 'KES',
      status: 'pending',
    };
    const creditNotes = new Map<string, Record<string, any>>();

    const tx: any = {
      payments: {
        findFirst: jest.fn(async ({ where }: any) => {
          if (
            where.id !== payment.id ||
            where.tenant_id !== payment.tenant_id ||
            (where.status && where.status !== payment.status) ||
            (where.invoice_id === null && payment.invoice_id !== null) ||
            (typeof where.invoice_id === 'string' &&
              where.invoice_id !== payment.invoice_id)
          ) {
            return null;
          }
          return { ...payment };
        }),
        updateMany: jest.fn(async ({ where, data }: any) => {
          if (
            where.id !== payment.id ||
            where.tenant_id !== payment.tenant_id ||
            (where.invoice_id && where.invoice_id !== payment.invoice_id)
          ) {
            return { count: 0 };
          }
          Object.assign(payment, data);
          return { count: 1 };
        }),
      },
      invoices: {
        updateMany: jest.fn(async ({ where, data }: any) => {
          if (
            where.id !== invoice.id ||
            where.tenant_id !== invoice.tenant_id
          ) {
            return { count: 0 };
          }
          const decrement = Number(data.amount_paid?.decrement ?? 0);
          if (
            decrement > 0 &&
            Number(invoice.amount_paid) < Number(where.amount_paid?.gte ?? 0)
          ) {
            return { count: 0 };
          }
          if (decrement > 0) invoice.amount_paid -= decrement;
          if (data.status) invoice.status = data.status;
          if (data.balance !== undefined) invoice.balance = data.balance;
          return { count: 1 };
        }),
        findFirst: jest.fn(async ({ where }: any) =>
          where.id === invoice.id && where.tenant_id === invoice.tenant_id
            ? { ...invoice }
            : null,
        ),
      },
      credit_notes: {
        updateMany: jest.fn(async ({ where, data }: any) => {
          const note = creditNotes.get(where.id);
          if (
            !note ||
            note.tenant_id !== where.tenant_id ||
            (where.status && note.status !== where.status) ||
            (where.deleted_at === null && note.deleted_at !== null) ||
            (where.amount !== undefined &&
              Number(note.amount) !== where.amount) ||
            (where.remaining_balance?.gte !== undefined &&
              Number(note.remaining_balance) < where.remaining_balance.gte) ||
            (where.remaining_balance === 0 && note.remaining_balance !== 0)
          ) {
            return { count: 0 };
          }
          const decrement = Number(data.remaining_balance?.decrement ?? 0);
          // remaining_balance is @db.Decimal; debit it exactly, the way
          // Postgres numeric would, not via float coercion.
          if (decrement > 0) {
            note.remaining_balance = new Prisma.Decimal(note.remaining_balance)
              .minus(decrement)
              .toNumber();
          }
          if (data.status) note.status = data.status;
          return { count: 1 };
        }),
      },
    };
    const prisma: any = { $transaction: (run: any) => run(tx) };
    const matching: any = {
      findCandidateInvoicesTx: jest.fn().mockResolvedValue([{ ...invoice }]),
      tryMultipleInvoiceMatch: jest.fn().mockResolvedValue(null),
      tryPartialMatch: jest.fn().mockResolvedValue(null),
      applyPaymentToInvoice: jest.fn(
        async (_paymentId: string, invoiceId: string, amount: any) => {
          payment.invoice_id = invoiceId;
          invoice.amount_paid += Number(amount);
          invoice.status = 'paid';
          return true;
        },
      ),
    };
    const credit: any = {
      createCreditNote: jest.fn(async (data: any) => {
        const note = {
          id: 'credit-over',
          tenant_id: data.tenantId,
          student_id: data.studentId,
          amount: data.amount,
          remaining_balance: data.amount,
          status: 'active',
          refund_id: null,
          deleted_at: null,
        };
        creditNotes.set(note.id, note);
        return note;
      }),
    };
    const engine = new ReconciliationEngineService(prisma, matching, credit);

    await expect(
      engine.reconcilePayment(payment.id, payment.tenant_id),
    ).resolves.toMatchObject({ status: 'overpayment' });
    expect(invoice.amount_paid).toBe(100);
    // The surplus reaches credit_notes as an exact Decimal (amount is
    // @db.Decimal), so assert its VALUE rather than a float identity.
    expect(
      new Prisma.Decimal(
        creditNotes.get('credit-over')!.remaining_balance,
      ).toFixed(2),
    ).toBe('50.00');

    await expect(
      reverseRefundAcrossAllocations(tx, payment.tenant_id, payment, 150),
    ).resolves.toBe(true);
    expect(invoice.amount_paid).toBe(0);
    expect(creditNotes.get('credit-over')).toMatchObject({
      remaining_balance: 0,
      status: 'used',
    });
  });
});
