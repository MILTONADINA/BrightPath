import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FinancialFeesService } from './financial-fees.service';
import { FinancialPaymentsService } from './financial-payments.service';
import { emptyObligationHeadroomTables } from '../common/testing/empty-obligation-headroom.spec-helper';

// These state-machine fixtures use exact whole currency units after the
// service boundary has converted Prisma Decimal values.
type ExactFixtureMoney = number;

type InvoiceRow = {
  id: string;
  tenant_id: string;
  student_id: string;
  total_amount: number; // justified: test fixture shape, not a stored column
  amount_paid: ExactFixtureMoney;
  balance: ExactFixtureMoney;
  status: string;
  currency: string;
  notes: string | null;
  deleted_at: Date | null;
};

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('manual invoice paid-total concurrency', () => {
  const TENANT = '11111111-1111-4111-8111-111111111111';
  const OTHER_TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const INVOICE = '22222222-2222-4222-8222-222222222222';
  const OTHER_INVOICE = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const STUDENT = '33333333-3333-4333-8333-333333333333';
  const USER = '44444444-4444-4444-8444-444444444444';

  function statefulServices(forceInterleaving = false) {
    const invoices: InvoiceRow[] = [
      {
        id: INVOICE,
        tenant_id: TENANT,
        student_id: STUDENT,
        total_amount: 100,
        amount_paid: 0,
        balance: 100,
        status: 'pending',
        currency: 'KES',
        notes: null,
        deleted_at: null,
      },
      {
        id: OTHER_INVOICE,
        tenant_id: OTHER_TENANT,
        student_id: STUDENT,
        total_amount: 500,
        amount_paid: 25,
        balance: 475,
        status: 'partial',
        currency: 'GHS',
        notes: 'OTHER-TENANT-INVOICE',
        deleted_at: null,
      },
    ];
    const paymentRows: Record<string, unknown>[] = [];
    const bothReadZero = deferred();
    const paymentCommitted = deferred();
    let initialReads = 0;

    const matches = (row: InvoiceRow, where: Record<string, any>) => {
      if (where.id !== undefined && row.id !== where.id) return false;
      if (where.tenant_id !== undefined && row.tenant_id !== where.tenant_id) {
        return false;
      }
      if (
        where.deleted_at !== undefined &&
        row.deleted_at !== where.deleted_at
      ) {
        return false;
      }
      if (where.status?.notIn && where.status.notIn.includes(row.status)) {
        return false;
      }
      if (where.amount_paid?.lte !== undefined) {
        return row.amount_paid <= Number(where.amount_paid.lte);
      }
      if (where.amount_paid !== undefined) {
        return row.amount_paid === Number(where.amount_paid);
      }
      return true;
    };
    const applyInvoiceData = (row: InvoiceRow, data: Record<string, any>) => {
      if (data.amount_paid?.increment !== undefined) {
        row.amount_paid += Number(data.amount_paid.increment);
      } else if (data.amount_paid !== undefined) {
        row.amount_paid = Number(data.amount_paid);
      }
      if (data.balance !== undefined) row.balance = Number(data.balance);
      if (data.status !== undefined) row.status = String(data.status);
      if (data.notes !== undefined) row.notes = data.notes as string | null;
      return { ...row };
    };

    const invoiceApi = () => ({
      findFirst: jest.fn(async ({ where }: { where: Record<string, any> }) => {
        const row = invoices.find((candidate) => matches(candidate, where));
        if (
          forceInterleaving &&
          row?.id === INVOICE &&
          row.amount_paid === 0 &&
          initialReads < 2
        ) {
          initialReads += 1;
          if (initialReads === 2) bothReadZero.resolve();
          await bothReadZero.promise;
        }
        return row
          ? { ...row, students: { organization_id: 'school-1' } }
          : null;
      }),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, any>;
          data: Record<string, any>;
        }) => {
          // The vulnerable PATCH must land after the payment transaction commits
          // so its stale absolute assignment deterministically erases the credit.
          if (
            forceInterleaving &&
            data.amount_paid !== undefined &&
            data.amount_paid?.increment === undefined
          ) {
            await paymentCommitted.promise;
          }
          const row = invoices.find((candidate) => matches(candidate, where));
          if (!row) return { count: 0 };
          applyInvoiceData(row, data);
          return { count: 1 };
        },
      ),
    });

    const txPayments = {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          ...data,
          id: `payment-${paymentRows.length + 1}`,
          notes: data.notes,
        };
        paymentRows.push(row);
        return row;
      }),
    };
    const prisma = {
      invoices: invoiceApi(),
      payments: txPayments,
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: STUDENT, organization_id: 'school-1' }),
      },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }),
      },
      $transaction: jest.fn(async (callback: (tx: any) => Promise<unknown>) => {
        const tx = {
          ...emptyObligationHeadroomTables(),
          invoices: invoiceApi(),
          payments: txPayments,
          students: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ id: STUDENT, organization_id: 'school-1' }),
          },
          $queryRaw: jest
            .fn()
            .mockImplementation((query: { strings: readonly string[] }) => {
              const sql = query.strings.join(' ');
              if (sql.includes('locked_invoice AS MATERIALIZED')) {
                return Promise.resolve([{ invoices: 1n }]);
              }
              if (sql.includes('locked_payment AS MATERIALIZED')) {
                return Promise.resolve([{ payments: 1n }]);
              }
              return Promise.resolve([
                {
                  poisoned_invoice_relation: false,
                  poisoned_payment_relation: false,
                },
              ]);
            }),
          $executeRaw: jest.fn().mockResolvedValue(0),
        };
        const result = await callback(tx);
        paymentCommitted.resolve();
        return result;
      }),
    } as unknown as PrismaService;

    return {
      fees: new FinancialFeesService(prisma),
      payments: new FinancialPaymentsService(prisma),
      invoices,
      paymentRows,
      tenantInvoice: () => invoices[0],
      otherInvoice: () => invoices[1],
    };
  }

  it('rejects a stale manual PATCH after a payment commits and preserves the credit', async () => {
    const db = statefulServices(true);

    const [manual, payment] = await Promise.allSettled([
      db.fees.updateInvoice(TENANT, INVOICE, {
        amount_paid: 10,
        notes: 'WRITER-B-MANUAL-PATCH',
      }),
      db.payments.recordPayment(TENANT, USER, {
        invoice_id: INVOICE,
        amount: '40.00',
        payment_method: 'cash',
        payment_date: '2026-08-14',
        notes: 'WRITER-A-PAYMENT-CREDIT',
      }),
    ]);

    expect(payment.status).toBe('fulfilled');
    expect(manual).toMatchObject({
      status: 'rejected',
      reason: expect.any(BadRequestException),
    });
    expect(db.paymentRows).toHaveLength(1);
    expect(db.paymentRows[0]).toMatchObject({
      amount: new Prisma.Decimal('40.00'),
      invoice_id: INVOICE,
      notes: 'WRITER-A-PAYMENT-CREDIT',
      status: 'completed',
    });
    expect(db.tenantInvoice()).toMatchObject({
      amount_paid: 40,
      balance: 60,
      status: 'partial',
      notes: null,
    });
    expect(db.otherInvoice()).toMatchObject({
      amount_paid: 25,
      balance: 475,
      status: 'partial',
      notes: 'OTHER-TENANT-INVOICE',
    });
    expect(db.invoices).toHaveLength(2);
  });

  it('W2-06a: refuses ordinary and retried manual collection while preserving payment credits', async () => {
    const db = statefulServices();

    await expect(
      db.fees.updateInvoice(TENANT, INVOICE, {
        amount_paid: 10,
        notes: 'ORDINARY-MANUAL-CORRECTION',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(db.tenantInvoice()).toMatchObject({
      amount_paid: 0,
      balance: 100,
      status: 'pending',
      notes: null,
    });

    await db.payments.recordPayment(TENANT, USER, {
      invoice_id: INVOICE,
      amount: '20.00',
      payment_method: 'cash',
      payment_date: '2026-08-14',
      notes: 'SEQUENTIAL-PAYMENT',
    });
    expect(db.tenantInvoice()).toMatchObject({
      amount_paid: 20,
      balance: 80,
      status: 'partial',
    });

    await expect(
      db.fees.updateInvoice(TENANT, INVOICE, {
        amount_paid: 35,
        notes: 'RETRIED-AFTER-REFRESH',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(db.tenantInvoice()).toMatchObject({
      amount_paid: 20,
      balance: 80,
      status: 'partial',
      notes: null,
    });
    expect(db.paymentRows).toHaveLength(1);
    expect(db.otherInvoice()).toMatchObject({
      amount_paid: 25,
      balance: 475,
      notes: 'OTHER-TENANT-INVOICE',
    });
    expect(db.invoices).toHaveLength(2);
  });
});
