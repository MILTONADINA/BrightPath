/** INV-MONEY-063 / SEC-045: complete statement rows and per-currency totals
 * must include ledger settlement without adding cancelled obligations or
 * summing different units. Unit delegates return a fixed coherent cohort.
 */
import { Prisma } from '@prisma/client';
import { asPrisma, asTx } from '../common/testing/prisma-double.spec-helper';
import {
  assertRowsMatchCurrencyTotals,
  getStudentStatementSnapshot,
} from './finance-student-statement.helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const STUDENT = '20000000-0000-4000-8000-000000000001';
const SCHOOL = '30000000-0000-4000-8000-000000000001';
const scope = { tenantWide: false, organizationIds: [SCHOOL] };
function fixture() {
  const invoices = [
    {
      id: 'i1',
      tenant_id: TENANT,
      student_id: STUDENT,
      currency: 'KES',
      status: 'pending',
      total_amount: '100.00',
      amount_paid: '10.00',
    },
    {
      id: 'i2',
      tenant_id: TENANT,
      student_id: STUDENT,
      currency: 'KES',
      status: 'pending',
      total_amount: '50.00',
      amount_paid: '0.00',
    },
    {
      id: 'i3',
      tenant_id: TENANT,
      student_id: STUDENT,
      currency: 'USD',
      status: 'pending',
      total_amount: '20.00',
      amount_paid: '0.00',
    },
    {
      id: 'i4',
      tenant_id: TENANT,
      student_id: STUDENT,
      currency: 'KES',
      status: 'cancelled',
      total_amount: '999.00',
      amount_paid: '0.00',
    },
  ];
  const payments = ['p1', 'p2'].map((id) => ({
    id,
    tenant_id: TENANT,
    student_id: STUDENT,
    invoice_id: null,
    invoices: null,
    amount: '1.00',
    currency: 'KES',
    status: 'completed',
  }));
  const allocations = [
    { obligation_id: 'i1', net_allocated: new Prisma.Decimal(90) },
    { obligation_id: 'i2', net_allocated: new Prisma.Decimal(25) },
  ];
  const page = <T extends { id: string }>(
    rows: T[],
    args: { take: number; cursor?: { id: string } },
  ) => {
    const start = args.cursor
      ? rows.findIndex((r) => r.id === args.cursor?.id) + 1
      : 0;
    return Promise.resolve(rows.slice(start, start + args.take));
  };
  const invoiceRead = jest.fn(
    (args: { take: number; cursor?: { id: string } }) => page(invoices, args),
  );
  const paymentRead = jest.fn(
    (args: { take: number; cursor?: { id: string } }) => page(payments, args),
  );
  const tx = asTx({
    invoices: {
      findMany: invoiceRead,
      groupBy: () =>
        Promise.resolve([
          {
            currency: 'KES',
            _sum: { total_amount: '150.00', amount_paid: '10.00' },
          },
          {
            currency: 'USD',
            _sum: { total_amount: '20.00', amount_paid: '0.00' },
          },
        ]),
    },
    payments: { findMany: paymentRead },
    $queryRaw: (sql: Prisma.Sql) =>
      Promise.resolve(
        sql.text.includes('AS net_allocated')
          ? allocations
          : [
              {
                poisoned_invoice_relation: false,
                poisoned_payment_relation: false,
              },
            ],
      ),
  });
  const transaction = jest.fn(
    <T>(run: (client: Prisma.TransactionClient) => Promise<T>) => run(tx),
  );
  return {
    prisma: asPrisma({ $transaction: transaction }),
    invoices,
    allocations,
    invoiceRead,
    paymentRead,
    transaction,
  };
}

it('reconciles paid rows and grouped totals after multiple internal pages without mutating legacy paid columns', async () => {
  const f = fixture();
  const before = structuredClone(f.invoices);
  const result = await getStudentStatementSnapshot(
    f.prisma,
    TENANT,
    STUDENT,
    scope,
    { internalBatchSize: 1 },
  );
  expect(result.data.invoices).toEqual([
    expect.objectContaining({
      id: 'i1',
      amount_paid: '100.00',
      status: 'paid',
    }),
    expect.objectContaining({
      id: 'i2',
      amount_paid: '25.00',
      status: 'partial',
    }),
    expect.objectContaining({
      id: 'i3',
      amount_paid: '0.00',
      status: 'pending',
    }),
    expect.objectContaining({
      id: 'i4',
      amount_paid: '0.00',
      status: 'cancelled',
    }),
  ]);
  expect(result.data.summary).toEqual({
    totalInvoiced: null,
    totalPaid: null,
    totalOutstanding: null,
    currencies: ['KES', 'USD'],
    byCurrency: [
      {
        currency: 'KES',
        totalInvoiced: '150.00',
        totalPaid: '125.00',
        totalOutstanding: '25.00',
      },
      {
        currency: 'USD',
        totalInvoiced: '20.00',
        totalPaid: '0.00',
        totalOutstanding: '20.00',
      },
    ],
  });
  expect(result.meta).toMatchObject({
    invoiceCount: 4,
    paymentCount: 2,
    complete: true,
    authorization: { scope: 'school' },
    coverage: { capped: false, estimated: false },
  });
  expect(f.invoices).toEqual(before);
  expect(f.invoiceRead).toHaveBeenCalledTimes(5);
  expect(f.paymentRead).toHaveBeenCalledTimes(3);
  expect(f.transaction).toHaveBeenCalledWith(expect.any(Function), {
    isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    timeout: 30_000,
  });
});

it('refuses a ledger over-allocation instead of publishing negative outstanding totals', async () => {
  const f = fixture();
  f.allocations[0].net_allocated = new Prisma.Decimal(91);
  await expect(
    getStudentStatementSnapshot(f.prisma, TENANT, STUDENT, scope),
  ).rejects.toThrow('Invoice ledger allocation does not reconcile');
  expect(f.transaction).toHaveBeenCalledTimes(1);
});

it('an absent tenant returns an empty, complete statement without opening a transaction', async () => {
  const f = fixture();
  const result = await getStudentStatementSnapshot(
    f.prisma,
    null,
    STUDENT,
    scope,
  );
  expect(result.data).toMatchObject({
    invoices: [],
    payments: [],
    summary: { currencies: [], totalPaid: null },
  });
  expect(result.meta.complete).toBe(true);
  expect(f.transaction).not.toHaveBeenCalled();
});

it('null and missing amounts reconcile as zero but never conceal a different currency cohort', () => {
  const rows = [
    {
      currency: 'KES',
      status: 'pending',
      total_amount: null,
      amount_paid: undefined,
    },
  ];
  const totals = [
    {
      currency: 'KES',
      totalInvoiced: '0.00',
      totalPaid: '0.00',
      totalOutstanding: '0.00',
    },
  ];
  expect(() => assertRowsMatchCurrencyTotals(rows, totals)).not.toThrow();
  expect(() =>
    assertRowsMatchCurrencyTotals(rows, [{ ...totals[0], currency: 'USD' }]),
  ).toThrow(
    'Statement rows and per-currency totals did not read the same cohort',
  );
});
