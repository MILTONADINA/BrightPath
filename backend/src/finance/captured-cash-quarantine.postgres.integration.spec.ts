import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import { Pool } from 'pg';
import { reverseCapturedFeeAllocations } from './captured-cash-quarantine.helper';

const IDS = {
  tenant: '10000000-0000-4000-8000-000000000101',
  organization: '20000000-0000-4000-8000-000000000101',
  otherOrganization: '20000000-0000-4000-8000-000000000102',
  student: '30000000-0000-4000-8000-000000000101',
  otherStudent: '30000000-0000-4000-8000-000000000102',
  year: '40000000-0000-4000-8000-000000000101',
  term: '50000000-0000-4000-8000-000000000101',
  invoiceOne: '60000000-0000-4000-8000-000000000101',
  invoiceTwo: '60000000-0000-4000-8000-000000000102',
  targetPayment: '70000000-0000-4000-8000-000000000101',
  siblingPayment: '70000000-0000-4000-8000-000000000102',
  creditNote: '80000000-0000-4000-8000-000000000101',
} as const;

type PaymentInput = {
  id?: string;
  amount: string;
  status?: string;
  method?: string;
  invoiceId?: string | null;
  studentId?: string;
  organizationId?: string;
  metadata?: unknown;
};

let pool: Pool;
let prisma: PrismaClient;

function requiredPostgresUrl(): string {
  const raw = process.env.R124_POSTGRES_URL;
  if (!raw) throw new Error('R124_POSTGRES_URL is required');
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_r124_lock_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error(
      'R124_POSTGRES_URL must target a dedicated local brightpath_r124_lock_* database',
    );
  }
  return raw;
}

async function resetFixture(): Promise<void> {
  await pool.query(`TRUNCATE TABLE
    credit_note_applications, credit_notes, refunds,
    stripe_financial_effects, payment_allocations, payments,
    invoice_items, invoices, fee_structures, student_guardians,
    guardians, students, terms, academic_years, profiles,
    organizations, tenants CASCADE`);
  await pool.query(
    `INSERT INTO tenants (id, timezone) VALUES ($1, 'Africa/Nairobi')`,
    [IDS.tenant],
  );
  await pool.query(
    `INSERT INTO organizations (id, tenant_id) VALUES ($2, $1), ($3, $1)`,
    [IDS.tenant, IDS.organization, IDS.otherOrganization],
  );
  await pool.query(
    `INSERT INTO academic_years (id, tenant_id) VALUES ($2, $1)`,
    [IDS.tenant, IDS.year],
  );
  await pool.query(
    `INSERT INTO terms (id, tenant_id, academic_year_id) VALUES ($2, $1, $3)`,
    [IDS.tenant, IDS.term, IDS.year],
  );
  await pool.query(
    `INSERT INTO students (
       id, tenant_id, organization_id, profile_id,
       first_name, last_name, admission_number
     ) VALUES
       ($4, $1, $2, NULL, 'Ada', 'Okafor', 'R124-A'),
       ($5, $1, $3, NULL, 'Kofi', 'Mensah', 'R124-B')`,
    [
      IDS.tenant,
      IDS.organization,
      IDS.otherOrganization,
      IDS.student,
      IDS.otherStudent,
    ],
  );
}

async function insertInvoice(
  id: string,
  amountPaid: string,
  total = '100.00',
): Promise<void> {
  const paid = Number(amountPaid);
  const gross = Number(total);
  const status = paid <= 0 ? 'pending' : paid >= gross ? 'paid' : 'partial';
  await pool.query(
    `INSERT INTO invoices (
       id, tenant_id, organization_id, student_id, academic_year_id,
       term_id, issue_date, due_date, subtotal, discount_amount,
       total_amount, amount_paid, balance, status, currency
     ) VALUES (
       $1, $2, $3, $4, $5, $6, '2026-08-01', '2099-08-31',
       $7::numeric, 0, $7::numeric, $8::numeric,
       $7::numeric - $8::numeric, $9, 'KES'
     )`,
    [
      id,
      IDS.tenant,
      IDS.organization,
      IDS.student,
      IDS.year,
      IDS.term,
      total,
      amountPaid,
      status,
    ],
  );
  await pool.query(
    `INSERT INTO invoice_items (
       tenant_id, invoice_id, fee_structure_id, quantity, unit_price, amount
     ) VALUES ($2, $1, NULL, 1, $3::numeric, $3::numeric)`,
    [id, IDS.tenant, total],
  );
}

async function insertPayment(input: PaymentInput): Promise<void> {
  const id = input.id ?? IDS.targetPayment;
  const studentId = input.studentId ?? IDS.student;
  const organizationId = input.organizationId ?? IDS.organization;
  await pool.query(
    `INSERT INTO payments (
       id, tenant_id, receipt_number, student_id, invoice_id,
       amount, payment_method, payment_reference, payment_date,
       status, metadata, currency, organization_id
     ) VALUES (
       $1, $2, $3, $4, $5, $6::numeric, $7, $8,
       '2026-08-20', $9, $10::jsonb, 'KES', $11
     )`,
    [
      id,
      IDS.tenant,
      `R124-${id.slice(-8)}`,
      studentId,
      input.invoiceId === undefined ? IDS.invoiceOne : input.invoiceId,
      input.amount,
      input.method ?? 'cash',
      `R124-REF-${id.slice(-8)}`,
      input.status ?? 'completed',
      JSON.stringify(input.metadata ?? {}),
      organizationId,
    ],
  );
}

async function reverseTarget(): Promise<number> {
  return prisma.$transaction(
    (tx) =>
      reverseCapturedFeeAllocations(tx, {
        tenantId: IDS.tenant,
        paymentId: IDS.targetPayment,
        processedAt: '2026-08-26T12:00:00.000Z',
      }),
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

async function invoiceState(id = IDS.invoiceOne) {
  const result = await pool.query<{
    amount_paid: string;
    balance: string;
    status: string;
  }>(
    `SELECT amount_paid::text, balance::text, status
     FROM invoices WHERE id=$1`,
    [id],
  );
  return result.rows[0];
}

async function paymentMetadata(id = IDS.targetPayment): Promise<unknown> {
  const result = await pool.query<{ metadata: unknown }>(
    'SELECT metadata FROM payments WHERE id=$1',
    [id],
  );
  return result.rows[0]?.metadata;
}

if (!process.env.R124_POSTGRES_URL) {
  describe('captured-cash PostgreSQL harness admission', () => {
    it('fails closed without its dedicated local database URL', () => {
      expect(requiredPostgresUrl).toThrow('R124_POSTGRES_URL is required');
    });
  });
}
const describePg = process.env.R124_POSTGRES_URL
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

describePg('captured-cash reversal on real PostgreSQL', () => {
  beforeAll(async () => {
    pool = new Pool({
      connectionString: requiredPostgresUrl(),
      max: 5,
      connectionTimeoutMillis: 5000,
    });
    pool.on('error', () => undefined);
    prisma = new PrismaClient({
      adapter: new PrismaPg(pool, { schema: 'public' }),
    });
    await prisma.$connect();
  });

  beforeEach(resetFixture);

  afterAll(async () => {
    await prisma.$disconnect().catch(() => undefined);
    await pool.end().catch(() => undefined);
  });

  it('reverses one clean direct captured-cash constituent', async () => {
    await insertInvoice(IDS.invoiceOne, '40.00');
    await insertPayment({ amount: '40.00' });

    await expect(reverseTarget()).resolves.toBe(0);
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '0.00',
      balance: '100.00',
      status: 'pending',
    });
  });

  it('rejects a pending direct ghost and rolls its scalar state back', async () => {
    await insertInvoice(IDS.invoiceOne, '40.00');
    await insertPayment({ amount: '40.00', status: 'pending' });

    await expect(reverseTarget()).rejects.toBeInstanceOf(ConflictException);
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '40.00',
      balance: '60.00',
      status: 'partial',
    });
  });

  it('reverses a direct target whose own student relation is poisoned', async () => {
    await insertInvoice(IDS.invoiceOne, '40.00');
    await insertPayment({
      amount: '40.00',
      studentId: IDS.otherStudent,
      organizationId: IDS.otherOrganization,
    });

    await expect(reverseTarget()).resolves.toBe(0);
    await expect(invoiceState()).resolves.toMatchObject({
      amount_paid: '0.00',
      balance: '100.00',
    });
  });

  it('reverses and neutralizes an exact metadata split', async () => {
    await insertInvoice(IDS.invoiceOne, '60.00');
    await insertInvoice(IDS.invoiceTwo, '40.00');
    await insertPayment({
      amount: '100.00',
      invoiceId: null,
      metadata: {
        invoice_allocations: [
          { invoice_id: IDS.invoiceOne, amount: '60.00' },
          { invoice_id: IDS.invoiceTwo, amount: '40.00' },
        ],
      },
    });

    await expect(reverseTarget()).resolves.toBe(0);
    await expect(invoiceState(IDS.invoiceOne)).resolves.toMatchObject({
      amount_paid: '0.00',
      balance: '100.00',
    });
    await expect(invoiceState(IDS.invoiceTwo)).resolves.toMatchObject({
      amount_paid: '0.00',
      balance: '100.00',
    });
    await expect(paymentMetadata()).resolves.toEqual({});
  });

  it('rejects malformed metadata without neutralizing or partially debiting', async () => {
    await insertInvoice(IDS.invoiceOne, '40.00');
    const metadata = { invoice_allocations: { invoice_id: IDS.invoiceOne } };
    await insertPayment({ amount: '40.00', invoiceId: null, metadata });

    await expect(reverseTarget()).rejects.toBeInstanceOf(ConflictException);
    await expect(invoiceState()).resolves.toMatchObject({
      amount_paid: '40.00',
      balance: '60.00',
    });
    await expect(paymentMetadata()).resolves.toEqual(metadata);
  });

  it('rejects an incoherent whole credit-note cohort with no partial debit', async () => {
    await insertInvoice(IDS.invoiceOne, '60.00');
    await insertPayment({ amount: '40.00' });
    await pool.query(
      `INSERT INTO credit_notes (
         id, tenant_id, student_id, amount, currency,
         remaining_balance, status
       ) VALUES ($1, $2, $3, 20, 'KES', 20, 'active')`,
      [IDS.creditNote, IDS.tenant, IDS.student],
    );
    await pool.query(
      `INSERT INTO credit_note_applications (
         tenant_id, credit_note_id, invoice_id, amount_applied
       ) VALUES ($1, $2, $3, 20)`,
      [IDS.tenant, IDS.creditNote, IDS.invoiceOne],
    );

    await expect(reverseTarget()).rejects.toBeInstanceOf(ConflictException);
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '60.00',
      balance: '40.00',
      status: 'partial',
    });
    const applications = await pool.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM credit_note_applications',
    );
    expect(applications.rows[0].count).toBe(1);
  });

  it('rejects an overpayment target and rolls back its attempted reversal', async () => {
    await insertInvoice(IDS.invoiceOne, '40.00');
    const metadata = {
      overpayment_allocation: {
        invoice_id: IDS.invoiceOne,
        invoice_amount: '40.00',
        credit_note_id: IDS.creditNote,
        credit_note_amount: '10.00',
      },
    };
    await insertPayment({ amount: '40.00', metadata });

    await expect(reverseTarget()).rejects.toBeInstanceOf(ConflictException);
    await expect(invoiceState()).resolves.toMatchObject({
      amount_paid: '40.00',
      balance: '60.00',
    });
    await expect(paymentMetadata()).resolves.toEqual(metadata);
  });

  it('rejects credit-note multiplicity across two invoices with no partial reversal', async () => {
    await insertInvoice(IDS.invoiceOne, '80.00');
    await insertInvoice(IDS.invoiceTwo, '80.00');
    await insertPayment({ amount: '80.00', invoiceId: null });
    await pool.query(
      `INSERT INTO payment_allocations (
         tenant_id, payment_id, invoice_id, amount
       ) VALUES
         ($1, $2, $3, 40),
         ($1, $2, $4, 40)`,
      [IDS.tenant, IDS.targetPayment, IDS.invoiceOne, IDS.invoiceTwo],
    );
    await pool.query(
      `INSERT INTO credit_notes (
         id, tenant_id, student_id, amount, currency,
         remaining_balance, status
       ) VALUES ($1, $2, $3, 40, 'KES', 0, 'used')`,
      [IDS.creditNote, IDS.tenant, IDS.student],
    );
    await pool.query(
      `INSERT INTO credit_note_applications (
         tenant_id, credit_note_id, invoice_id, amount_applied
       ) VALUES
         ($1, $2, $3, 20),
         ($1, $2, $4, 20)`,
      [IDS.tenant, IDS.creditNote, IDS.invoiceOne, IDS.invoiceTwo],
    );

    await expect(reverseTarget()).rejects.toBeInstanceOf(ConflictException);
    await expect(invoiceState(IDS.invoiceOne)).resolves.toMatchObject({
      amount_paid: '80.00',
      balance: '20.00',
    });
    await expect(invoiceState(IDS.invoiceTwo)).resolves.toMatchObject({
      amount_paid: '80.00',
      balance: '20.00',
    });
    const allocations = await pool.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM payment_allocations',
    );
    expect(allocations.rows[0].count).toBe(2);
  });

  it('rejects duplicate sibling metadata identities without a partial debit', async () => {
    await insertInvoice(IDS.invoiceOne, '100.00', '200.00');
    await insertPayment({ amount: '40.00' });
    const siblingMetadata = {
      invoice_allocations: [
        { invoice_id: IDS.invoiceOne, amount: '60.00' },
        { invoice_id: IDS.invoiceOne, amount: '40.00' },
      ],
      manual_refund_version: 'v1',
      manual_refund_representation: 'metadata_v1',
      manual_refunded_amount: '20.00',
      manual_refund_allocations: [
        { invoice_id: IDS.invoiceOne, amount: '20.00' },
      ],
    };
    await insertPayment({
      id: IDS.siblingPayment,
      amount: '100.00',
      metadata: siblingMetadata,
    });

    await expect(reverseTarget()).rejects.toBeInstanceOf(ConflictException);
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '100.00',
      balance: '100.00',
      status: 'partial',
    });
    await expect(paymentMetadata(IDS.siblingPayment)).resolves.toEqual(
      siblingMetadata,
    );
  });

  it('rejects a terminal Stripe metadata split counted above provider net', async () => {
    await insertInvoice(IDS.invoiceOne, '140.00', '200.00');
    await insertPayment({ amount: '40.00' });
    const siblingMetadata = {
      invoice_allocations: [{ invoice_id: IDS.invoiceOne, amount: '100.00' }],
      stripe_financial_version: 'v1',
      stripe_original_amount: '100.00',
      refunded_amount: '100.00',
      stripe_disputed_amount: '0.00',
      stripe_financial_state: 'refunded',
    };
    await insertPayment({
      id: IDS.siblingPayment,
      amount: '100.00',
      status: 'refunded',
      method: 'stripe',
      invoiceId: null,
      metadata: siblingMetadata,
    });

    await expect(reverseTarget()).rejects.toBeInstanceOf(ConflictException);
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '140.00',
      balance: '60.00',
      status: 'partial',
    });
    await expect(paymentMetadata(IDS.siblingPayment)).resolves.toEqual(
      siblingMetadata,
    );
  });

  it('rejects mixed manual and provider reversals whose Stripe metadata net is zero', async () => {
    await insertInvoice(IDS.invoiceOne, '140.00', '200.00');
    await insertPayment({ amount: '40.00' });
    const siblingMetadata = {
      invoice_allocations: [{ invoice_id: IDS.invoiceOne, amount: '100.00' }],
      manual_refund_version: 'v1',
      manual_refund_representation: 'metadata_v1',
      manual_refunded_amount: '20.00',
      manual_refund_allocations: [
        { invoice_id: IDS.invoiceOne, amount: '20.00' },
      ],
      stripe_financial_version: 'v1',
      stripe_original_amount: '100.00',
      refunded_amount: '80.00',
      stripe_disputed_amount: '0.00',
      stripe_financial_state: 'partially_refunded',
    };
    await insertPayment({
      id: IDS.siblingPayment,
      amount: '100.00',
      status: 'refunded',
      method: 'stripe',
      invoiceId: IDS.invoiceOne,
      metadata: siblingMetadata,
    });

    await expect(reverseTarget()).rejects.toBeInstanceOf(ConflictException);
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '140.00',
      balance: '60.00',
      status: 'partial',
    });
    await expect(paymentMetadata(IDS.siblingPayment)).resolves.toEqual(
      siblingMetadata,
    );
  });
});
