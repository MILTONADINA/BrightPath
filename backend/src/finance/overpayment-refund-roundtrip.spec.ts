import { Prisma } from '@prisma/client';
import { ReconciliationEngineService } from './reconciliation-engine.service';
import { reverseRefundAcrossAllocations } from './refund-allocation-reversal.helper';

describe('overpayment refund round trip', () => {
  it('fully refunds both the invoice credit and the originating surplus note', async () => {
    const payment: Record<string, any> = {
      id: 'pay-over',
      tenant_id: 'tenant-1',
      student_id: 'student-1',
      amount: '150.00',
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
      total_amount: '100.00',
      amount_paid: '0.00',
      currency: 'KES',
      status: 'pending',
    };
    const creditNotes = new Map<string, Record<string, any>>();

    const tx: any = {
      $queryRaw: jest.fn(async (query: { strings?: string[] }) => {
        const sql = query.strings?.join('') ?? '';
        if (sql.includes('locked_payment AS MATERIALIZED')) {
          return [{ payments: 1n }];
        }
        if (sql.includes('locked_invoice AS MATERIALIZED')) {
          return [{ invoices: 1n }];
        }
        return [
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ];
      }),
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
          const decrement = new Prisma.Decimal(
            data.amount_paid?.decrement ?? '0.00',
          );
          if (
            decrement.isPositive() &&
            new Prisma.Decimal(invoice.amount_paid).lessThan(
              where.amount_paid?.gte ?? '0.00',
            )
          ) {
            return { count: 0 };
          }
          if (decrement.isPositive()) {
            invoice.amount_paid = new Prisma.Decimal(invoice.amount_paid)
              .minus(decrement)
              .toFixed(2);
          }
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
              !new Prisma.Decimal(note.amount).equals(where.amount)) ||
            (where.remaining_balance?.gte !== undefined &&
              new Prisma.Decimal(note.remaining_balance).lessThan(
                where.remaining_balance.gte,
              )) ||
            (where.remaining_balance !== undefined &&
              typeof where.remaining_balance !== 'object' &&
              !new Prisma.Decimal(note.remaining_balance).equals(
                where.remaining_balance,
              ))
          ) {
            return { count: 0 };
          }
          const decrement = new Prisma.Decimal(
            data.remaining_balance?.decrement ?? '0.00',
          );
          // remaining_balance is @db.Decimal; debit it exactly, the way
          // Postgres numeric would, not via float coercion.
          if (decrement.isPositive()) {
            note.remaining_balance = new Prisma.Decimal(note.remaining_balance)
              .minus(decrement)
              .toFixed(2);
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
        async (
          _paymentId: string,
          invoiceId: string,
          amount: any,
          _tenantId: string,
          _tx: unknown,
          _expectedPayment: unknown,
          _actorScope: unknown,
          completeStagedGraph?: () => Promise<void>,
        ) => {
          payment.invoice_id = invoiceId;
          invoice.amount_paid = new Prisma.Decimal(invoice.amount_paid)
            .plus(amount)
            .toFixed(2);
          invoice.status = 'paid';
          await completeStagedGraph?.();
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
    expect(invoice.amount_paid).toBe('100.00');
    // The surplus reaches credit_notes as an exact Decimal (amount is
    // @db.Decimal), so assert its VALUE rather than a float identity.
    expect(
      new Prisma.Decimal(
        creditNotes.get('credit-over')!.remaining_balance,
      ).toFixed(2),
    ).toBe('50.00');

    await expect(
      reverseRefundAcrossAllocations(
        tx,
        payment.tenant_id,
        payment,
        '150.00',
        '11111111-1111-4111-8111-111111111111',
      ),
    ).resolves.toBe(true);
    expect(invoice.amount_paid).toBe('0.00');
    expect(creditNotes.get('credit-over')).toMatchObject({
      remaining_balance: '0.00',
      status: 'used',
    });
  });
});
