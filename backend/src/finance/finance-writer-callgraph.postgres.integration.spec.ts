import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { Pool } from 'pg';
import type { PrismaService } from '../prisma/prisma.service';
import { createManualPayment } from './manual-payment-create.helper';
import { completeReceipt } from './receipt-completion.helper';
import { writeNonMoneyReceiptStatus } from './receipt-status-write';
import { settlePaymentInstallment } from './payment-installment-settlement.helper';
import { applyPaymentToInvoiceRun } from './reconciliation-apply.helper';
import { applyPaymentAcrossInvoices } from './reconciliation-multi-apply';
import {
  MobileMoneySettlementKind,
  MobileMoneySettlementProvider,
  type MobileMoneySettlementDto,
} from './dto/mobile-money-settlement.dto';
import {
  settleFeePaymentInTransaction,
  settleSubscriptionPaymentInTransaction,
} from './mobile-money-settlement.queries';
import {
  quarantineProviderConfirmedMpesa,
  settleQueriedMpesaPayment,
} from '../financial/financial-mpesa-quarantine.helper';
import { applyPaymentUpdate } from './payment-recredit';
import { reverseOverpaymentRefund } from './refund-overpayment-reversal.helper';
import { reverseRefundAcrossAllocations } from './refund-allocation-reversal.helper';
import { recordManualRefundOnPayment } from './refund-payment-state.helper';
import {
  persistStripeRefundOperationResult,
  reserveStripeRefundOperation,
} from './stripe-refund-reservation.helper';
import { ReconciliationMatchingService } from './reconciliation-matching.service';
import { ReconciliationCreditService } from './reconciliation-credit.service';
import { ReconciliationEngineService } from './reconciliation-engine.service';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { FinanceRelationIntegrityException } from './finance-relation-integrity-preflight.helper';

// INV-MONEY-011/015, INV-CONTRACT-024, INV-CONC-001:
// execute the production finance writers against the applied schema on the
// runner-owned PostgreSQL 17 database. This suite deliberately has no mocked
// Prisma delegate or SQL-shaped substitute.
const IDS = {
  tenant: '10000000-0000-4000-8000-000000000201',
  organization: '20000000-0000-4000-8000-000000000201',
  profile: '30000000-0000-4000-8000-000000000201',
  actor: '30000000-0000-4000-8000-000000000201',
  student: '40000000-0000-4000-8000-000000000201',
  year: '50000000-0000-4000-8000-000000000201',
  term: '60000000-0000-4000-8000-000000000201',
  fee: '70000000-0000-4000-8000-000000000201',
  invoiceOne: '80000000-0000-4000-8000-000000000201',
  invoiceTwo: '80000000-0000-4000-8000-000000000202',
  paymentOne: '90000000-0000-4000-8000-000000000201',
  paymentTwo: '90000000-0000-4000-8000-000000000202',
  plan: 'a0000000-0000-4000-8000-000000000201',
  installment: 'b0000000-0000-4000-8000-000000000201',
  creditNote: 'c0000000-0000-4000-8000-000000000201',
  refund: 'd0000000-0000-4000-8000-000000000201',
  operation: 'e0000000-0000-4000-8000-000000000201',
  tenantTwo: '10000000-0000-4000-8000-000000000202',
  organizationTwo: '20000000-0000-4000-8000-000000000202',
  studentTwo: '40000000-0000-4000-8000-000000000202',
} as const;

type PaymentSeed = {
  id?: string;
  amount: string;
  status?: string;
  method?: string;
  invoiceId?: string | null;
  reference?: string | null;
  metadata?: unknown;
};

const RESET_FIXTURE_HOOK_TIMEOUT_MS = 300_000;

let pool: Pool;
let prisma: PrismaClient;

function requiredPostgresUrl(): string {
  const raw = process.env.R124_WRITER_POSTGRES_URL;
  if (!raw) throw new Error('R124_WRITER_POSTGRES_URL is required');
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_r124_lock_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error(
      'R124_WRITER_POSTGRES_URL must target a dedicated local brightpath_r124_lock_* database',
    );
  }
  return raw;
}

async function resetFixture(): Promise<void> {
  const resetClient = await pool.connect();
  try {
    await resetClient.query('BEGIN');
    await resetClient.query("SET LOCAL lock_timeout='15s'");
    // The retained-record guards (payment_reversals, ...) stay enabled in the
    // migration DDL; this disposable test database skips triggers for the
    // fixture reset only, inside this transaction (superuser, local proof DB).
    await resetClient.query("SET LOCAL session_replication_role = 'replica'");
    await resetClient.query(`TRUNCATE TABLE
    public.notifications, public.idempotency_keys,
    public.credit_note_applications, public.credit_notes, public.refunds,
    public.payment_installments, public.payment_plans,
    public.payment_allocations, public.payments,
    public.subscription_payments, public.subscription_invoices,
    public.invoice_items, public.invoices, public.fee_structures,
    public.student_guardians, public.guardians, public.students,
    public.terms, public.academic_years, public.profiles, public.users,
    public.schools, public.organizations, public.tenants CASCADE`);
    await resetClient.query('TRUNCATE TABLE auth.users CASCADE');
    await resetClient.query(`INSERT INTO auth.users (id) VALUES ($1)`, [
      IDS.profile,
    ]);
    await resetClient.query(
      `INSERT INTO public.tenants (
       id, name, type, slug, country_code, timezone, currency
     ) VALUES ($1, 'Writer Proof', 'school', 'writer-proof', 'KE',
       'Africa/Nairobi', 'KES')`,
      [IDS.tenant],
    );
    await resetClient.query(
      `WITH org AS (
         INSERT INTO public.organizations (id, tenant_id, name, type)
         VALUES ($1, $2, 'Writer Proof School', 'school') RETURNING id
       )
       INSERT INTO public.schools (tenant_id, organization_id, name)
       SELECT $2, id, 'Writer Proof School' FROM org`,
      [IDS.organization, IDS.tenant],
    );
    await resetClient.query(
      `INSERT INTO public.users (
       id, tenant_id, email, first_name, last_name
     ) VALUES ($1, $2, 'ada.writer@example.test', 'Ada', 'Writer')`,
      [IDS.actor, IDS.tenant],
    );
    await resetClient.query(
      `INSERT INTO public.profiles (
       id, tenant_id, organization_id, full_name, email
     ) VALUES ($1, $2, $3, 'Ada Writer', 'ada.writer@example.test')`,
      [IDS.profile, IDS.tenant, IDS.organization],
    );
    await resetClient.query(
      `INSERT INTO public.academic_years (
       id, tenant_id, name, start_date, end_date, status
     ) VALUES ($1, $2, '2026', '2026-01-01', '2026-12-31', 'active')`,
      [IDS.year, IDS.tenant],
    );
    await resetClient.query(
      `INSERT INTO public.terms (
       id, tenant_id, academic_year_id, name, number, start_date, end_date
     ) VALUES ($1, $2, $3, 'Term 1', 1, '2026-01-01', '2026-04-30')`,
      [IDS.term, IDS.tenant, IDS.year],
    );
    await resetClient.query(
      `INSERT INTO public.students (
       id, tenant_id, organization_id, profile_id, admission_number,
       first_name, last_name, date_of_birth, gender, enrollment_date
     ) VALUES ($1, $2, $3, $4, 'WRITER-1', 'Ada', 'Okafor',
       '2014-01-01', 'female', '2026-01-01')`,
      [IDS.student, IDS.tenant, IDS.organization, IDS.profile],
    );
    await resetClient.query(
      `INSERT INTO public.fee_structures (
       id, tenant_id, organization_id, academic_year_id, name, category,
       amount, billing_frequency
     ) VALUES ($1, $2, $3, $4, 'Tuition', 'tuition', 100, 'termly')`,
      [IDS.fee, IDS.tenant, IDS.organization, IDS.year],
    );
    await resetClient.query('COMMIT');
  } catch (error) {
    await resetClient.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    resetClient.release();
  }
}

async function insertInvoice(
  id: string,
  total: string,
  paid = '0.00',
): Promise<void> {
  const totalAmount = new Prisma.Decimal(total);
  const paidAmount = new Prisma.Decimal(paid);
  const status = paidAmount.lessThanOrEqualTo(0)
    ? 'pending'
    : paidAmount.greaterThanOrEqualTo(totalAmount)
      ? 'paid'
      : 'partial';
  const balance = totalAmount.minus(paidAmount).toFixed(2);
  await pool.query(
    `INSERT INTO public.invoices (
       id, tenant_id, organization_id, invoice_number, student_id,
       academic_year_id, term_id, issue_date, due_date, subtotal,
       discount_amount, total_amount, amount_paid, balance, status,
       created_by, currency
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, '2026-08-01',
       '2026-12-31', $8::numeric, 0, $8::numeric, $9::numeric,
       $10::numeric, $11, $12, 'KES')`,
    [
      id,
      IDS.tenant,
      IDS.organization,
      `INV-${id.slice(-6)}`,
      IDS.student,
      IDS.year,
      IDS.term,
      total,
      paid,
      balance,
      status,
      IDS.actor,
    ],
  );
  await pool.query(
    `INSERT INTO public.invoice_items (
       tenant_id, invoice_id, fee_structure_id, description,
       quantity, unit_price, amount
     ) VALUES ($1, $2, $3, 'Tuition', 1, $4::numeric, $4::numeric)`,
    [IDS.tenant, id, IDS.fee, total],
  );
}

async function insertPayment(seed: PaymentSeed): Promise<void> {
  const id = seed.id ?? IDS.paymentOne;
  await pool.query(
    `INSERT INTO public.payments (
       id, tenant_id, organization_id, receipt_number, student_id,
       invoice_id, amount, payment_method, payment_reference,
       payment_date, processed_by, status, metadata, currency
     ) VALUES ($1, $2, $3, $4, $5, $6, $7::numeric, $8, $9,
       '2026-08-20', $10, $11, $12::jsonb, 'KES')`,
    [
      id,
      IDS.tenant,
      IDS.organization,
      `REC-${id.slice(-6)}`,
      IDS.student,
      seed.invoiceId === undefined ? IDS.invoiceOne : seed.invoiceId,
      seed.amount,
      seed.method ?? 'cash',
      seed.reference === undefined ? `REF-${id.slice(-6)}` : seed.reference,
      IDS.actor,
      seed.status ?? 'completed',
      JSON.stringify(seed.metadata ?? {}),
    ],
  );
}

async function invoiceState(id: string = IDS.invoiceOne) {
  const result = await pool.query<{
    amount_paid: string;
    balance: string;
    status: string;
  }>(
    `SELECT amount_paid::text, balance::text, status
     FROM public.invoices WHERE id=$1`,
    [id],
  );
  return result.rows[0];
}

async function paymentState(id: string = IDS.paymentOne) {
  const result = await pool.query<{
    invoice_id: string | null;
    status: string;
    metadata: Record<string, unknown> | null;
  }>(
    `SELECT invoice_id, status, metadata
     FROM public.payments WHERE id=$1`,
    [id],
  );
  return result.rows[0];
}

function service(): PrismaService {
  return prisma as unknown as PrismaService;
}

async function assertPaymentRelations(
  context: string,
  paymentId = IDS.paymentOne,
): Promise<void> {
  await prisma.$transaction((tx) =>
    lockAndAssertPaymentRelations(tx, {
      tenantId: IDS.tenant,
      paymentId,
      context,
    }),
  );
}

function exactOverpaymentMetadata(args?: {
  refundId?: string;
  corruptOrdinaryManualState?: boolean;
}): Record<string, unknown> {
  const metadata: Record<string, unknown> = {
    invoice_allocations: [{ invoice_id: IDS.invoiceOne, amount: '60.00' }],
    overpayment_allocation: {
      invoice_id: IDS.invoiceOne,
      invoice_amount: '60.00',
      credit_note_id: IDS.creditNote,
      credit_note_amount: '40.00',
    },
  };
  if (args?.refundId) {
    Object.assign(metadata, {
      overpayment_debit_version: 'v1',
      overpayment_debits: [
        {
          kind: 'refund',
          source_id: args.refundId,
          invoice_id: IDS.invoiceOne,
          credit_note_id: IDS.creditNote,
          invoice_amount: '0.00',
          credit_note_amount: '20.00',
        },
      ],
      manual_overpayment_refund: {
        invoice_amount: '0.00',
        credit_note_amount: '20.00',
      },
      manual_refunded_amount: '20.00',
    });
  }
  if (args?.corruptOrdinaryManualState) {
    Object.assign(metadata, {
      manual_refund_version: 'garbage',
      manual_refund_representation: 'direct_v1',
      manual_refund_allocations: [
        { invoice_id: IDS.invoiceOne, amount: '20.00' },
      ],
    });
  }
  return metadata;
}

if (!process.env.R124_WRITER_POSTGRES_URL) {
  describe('production finance writer PostgreSQL harness admission', () => {
    it('fails closed without its dedicated local database URL', () => {
      expect(requiredPostgresUrl).toThrow(
        'R124_WRITER_POSTGRES_URL is required',
      );
    });
  });
}
const describePg = process.env.R124_WRITER_POSTGRES_URL
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

describePg('production finance writer call graphs on real PostgreSQL', () => {
  beforeAll(async () => {
    pool = new Pool({
      connectionString: requiredPostgresUrl(),
      max: 12,
      connectionTimeoutMillis: 5000,
    });
    pool.on('error', () => undefined);
    const version = await pool.query<{ server_version_num: string }>(
      'SHOW server_version_num',
    );
    expect(Math.trunc(Number(version.rows[0].server_version_num) / 10000)).toBe(
      17,
    );
    prisma = new PrismaClient({
      adapter: new PrismaPg(pool, { schema: 'public' }),
    });
    await prisma.$connect();
  });

  // resetFixture TRUNCATEs the finance tables with CASCADE across the whole
  // applied schema (hundreds of tables), which costs seconds on an idle host
  // and tens of seconds on a loaded one. The 60 s jest default failed the hook,
  // not any product call (no product $transaction option is involved), so the
  // hook alone gets a larger budget; every case keeps the config timeout.
  beforeEach(resetFixture, RESET_FIXTURE_HOOK_TIMEOUT_MS);

  afterAll(async () => {
    await prisma.$disconnect().catch(() => undefined);
    await pool.end().catch(() => undefined);
  });

  it('serializes concurrent manual-payment replays to one payment and one invoice credit', async () => {
    await insertInvoice(IDS.invoiceOne, '100.00');
    const request: Prisma.paymentsUncheckedCreateInput = {
      id: IDS.paymentOne,
      tenant_id: IDS.tenant,
      organization_id: IDS.organization,
      receipt_number: 'REC-MANUAL-ONE',
      student_id: IDS.student,
      invoice_id: IDS.invoiceOne,
      amount: '40.00',
      payment_method: 'cash',
      payment_reference: 'manual-proof-one',
      payment_date: new Date('2026-08-20T00:00:00.000Z'),
      processed_by: IDS.actor,
      status: 'completed',
      currency: 'KES',
    };

    const settled = await Promise.allSettled([
      createManualPayment(service(), IDS.tenant, IDS.actor, request),
      createManualPayment(service(), IDS.tenant, IDS.actor, request),
    ]);
    expect(settled.every((result) => result.status === 'fulfilled')).toBe(true);
    const results = settled.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value] : [],
    );
    expect(results.map((result) => result.created).sort()).toEqual([
      false,
      true,
    ]);
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '40.00',
      balance: '60.00',
      status: 'partial',
    });
    const count = await pool.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM public.payments',
    );
    expect(count.rows[0].count).toBe(1);
  });

  it('completes a pending receipt once and does not double-credit its invoice on replay', async () => {
    await insertInvoice(IDS.invoiceOne, '100.00');
    await insertPayment({ amount: '30.00', status: 'pending' });

    const first = await prisma.$transaction((tx) =>
      completeReceipt(tx, IDS.tenant, IDS.paymentOne, { notes: 'verified' }),
    );
    const replay = await prisma.$transaction((tx) =>
      completeReceipt(tx, IDS.tenant, IDS.paymentOne, { notes: 'verified' }),
    );

    expect(first).toEqual({ changed: true, previousStatus: 'pending' });
    expect(replay).toEqual({ changed: false, previousStatus: 'completed' });
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '30.00',
      balance: '70.00',
      status: 'partial',
    });
  });

  it('downgrades a money-received receipt with one exact reversal and rejects a stale replay', async () => {
    await insertInvoice(IDS.invoiceOne, '100.00', '30.00');
    await insertPayment({ amount: '30.00', status: 'completed' });
    const observed = {
      status: 'completed',
      invoice_id: IDS.invoiceOne,
      amount: new Prisma.Decimal('30.00'),
    };

    await expect(
      prisma.$transaction((tx) =>
        writeNonMoneyReceiptStatus(
          tx,
          IDS.tenant,
          IDS.paymentOne,
          'rejected',
          observed,
          { notes: 'real PostgreSQL reversal' },
        ),
      ),
    ).resolves.toBe('rejected');
    await expect(
      prisma.$transaction((tx) =>
        writeNonMoneyReceiptStatus(
          tx,
          IDS.tenant,
          IDS.paymentOne,
          'failed',
          observed,
          {},
        ),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '0.00',
      balance: '100.00',
      status: 'pending',
    });
    const payment = await pool.query<{
      status: string;
      notes: string | null;
    }>('SELECT status, notes FROM public.payments WHERE id=$1', [
      IDS.paymentOne,
    ]);
    expect(payment.rows[0]).toEqual({
      status: 'rejected',
      notes: 'real PostgreSQL reversal',
    });
  });

  it('settles one installment and closes its plan with one exact invoice credit', async () => {
    await insertInvoice(IDS.invoiceOne, '100.00');
    await pool.query(
      `INSERT INTO public.payment_plans (
         id, tenant_id, student_id, invoice_id, total_amount, currency,
         installments_count, frequency, start_date, end_date, status,
         created_by
       ) VALUES ($1, $2, $3, $4, 30, 'KES', 1, 'monthly',
         '2026-08-01', '2026-09-01', 'active', $5)`,
      [IDS.plan, IDS.tenant, IDS.student, IDS.invoiceOne, IDS.actor],
    );
    await pool.query(
      `INSERT INTO public.payment_installments (
         id, tenant_id, payment_plan_id, installment_number,
         due_date, amount, status
       ) VALUES ($1, $2, $3, 1, '2026-09-01', 30, 'pending')`,
      [IDS.installment, IDS.tenant, IDS.plan],
    );

    const settled = await settlePaymentInstallment(
      service(),
      IDS.tenant,
      IDS.plan,
      IDS.installment,
      IDS.actor,
    );

    expect(settled).toMatchObject({
      status: 'paid',
      payment_id: IDS.installment,
    });
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '30.00',
      balance: '70.00',
      status: 'partial',
    });
    const plan = await pool.query<{ status: string; payments: number }>(
      `SELECT plan.status,
        (SELECT count(*)::int FROM public.payments) AS payments
       FROM public.payment_plans plan WHERE plan.id=$1`,
      [IDS.plan],
    );
    expect(plan.rows[0]).toEqual({ status: 'completed', payments: 1 });
  });

  it('replays an already-settled installment without duplicating its payment or invoice credit', async () => {
    await insertInvoice(IDS.invoiceOne, '100.00', '30.00');
    await insertPayment({
      id: IDS.installment,
      amount: '30.00',
      method: 'manual_installment',
      reference: `installment:${IDS.installment}`,
    });
    await pool.query(
      `INSERT INTO public.payment_plans (
         id, tenant_id, student_id, invoice_id, total_amount, currency,
         installments_count, frequency, start_date, end_date, status,
         created_by
       ) VALUES ($1, $2, $3, $4, 30, 'KES', 1, 'monthly',
         '2026-08-01', '2026-09-01', 'active', $5)`,
      [IDS.plan, IDS.tenant, IDS.student, IDS.invoiceOne, IDS.actor],
    );
    await pool.query(
      `INSERT INTO public.payment_installments (
         id, tenant_id, payment_plan_id, installment_number,
         due_date, amount, status, paid_date, paid_amount, payment_id
       ) VALUES ($1, $2, $3, 1, '2026-09-01', 30, 'paid',
         '2026-08-26', 30, $1)`,
      [IDS.installment, IDS.tenant, IDS.plan],
    );

    await expect(
      settlePaymentInstallment(
        service(),
        IDS.tenant,
        IDS.plan,
        IDS.installment,
        IDS.actor,
      ),
    ).resolves.toMatchObject({
      status: 'paid',
      payment_id: IDS.installment,
    });
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '30.00',
      balance: '70.00',
      status: 'partial',
    });
    const state = await pool.query<{
      plan_status: string;
      payments: number;
    }>(
      `SELECT plan.status AS plan_status,
        (SELECT count(*)::int FROM public.payments) AS payments
       FROM public.payment_plans plan WHERE plan.id=$1`,
      [IDS.plan],
    );
    expect(state.rows[0]).toEqual({ plan_status: 'completed', payments: 1 });
  });

  it('applies one completed payment through the production single-invoice reconciler', async () => {
    await insertInvoice(IDS.invoiceOne, '100.00');
    await insertPayment({ amount: '40.00', invoiceId: null });

    await expect(
      prisma.$transaction((tx) =>
        applyPaymentToInvoiceRun(tx, {
          paymentId: IDS.paymentOne,
          invoiceId: IDS.invoiceOne,
          amount: '40.00',
          tenantId: IDS.tenant,
          expectedPaymentAmount: '40.00',
          expectedPaymentCurrency: 'KES',
        }),
      ),
    ).resolves.toBe(true);
    await expect(paymentState()).resolves.toMatchObject({
      invoice_id: IDS.invoiceOne,
      status: 'completed',
    });
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '40.00',
      balance: '60.00',
      status: 'partial',
    });
  });

  it('applies one payment across two invoices with an exact durable split', async () => {
    await insertInvoice(IDS.invoiceOne, '30.00');
    await insertInvoice(IDS.invoiceTwo, '40.00');
    await insertPayment({ amount: '70.00', invoiceId: null });

    await expect(
      prisma.$transaction((tx) =>
        applyPaymentAcrossInvoices(
          tx,
          IDS.paymentOne,
          IDS.tenant,
          new Prisma.Decimal('70.00'),
          [
            { invoiceId: IDS.invoiceOne, amount: '30.00' },
            { invoiceId: IDS.invoiceTwo, amount: '40.00' },
          ],
          'KES',
        ),
      ),
    ).resolves.toEqual([IDS.invoiceOne, IDS.invoiceTwo]);
    await expect(invoiceState(IDS.invoiceOne)).resolves.toMatchObject({
      amount_paid: '30.00',
      status: 'paid',
    });
    await expect(invoiceState(IDS.invoiceTwo)).resolves.toMatchObject({
      amount_paid: '40.00',
      status: 'paid',
    });
    await expect(paymentState()).resolves.toMatchObject({
      invoice_id: IDS.invoiceOne,
      metadata: {
        invoice_allocations: [
          { invoice_id: IDS.invoiceOne, amount: '30.00' },
          { invoice_id: IDS.invoiceTwo, amount: '40.00' },
        ],
      },
    });
  });

  it('rolls back the payment claim and earlier invoice credit when a later split cannot land', async () => {
    await insertInvoice(IDS.invoiceOne, '40.00');
    await insertInvoice(IDS.invoiceTwo, '40.00');
    await insertPayment({ amount: '90.00', invoiceId: null });

    await expect(
      prisma.$transaction((tx) =>
        applyPaymentAcrossInvoices(
          tx,
          IDS.paymentOne,
          IDS.tenant,
          new Prisma.Decimal('90.00'),
          [
            { invoiceId: IDS.invoiceOne, amount: '40.00' },
            { invoiceId: IDS.invoiceTwo, amount: '50.00' },
          ],
          'KES',
        ),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(paymentState()).resolves.toMatchObject({ invoice_id: null });
    await expect(invoiceState(IDS.invoiceOne)).resolves.toMatchObject({
      amount_paid: '0.00',
      status: 'pending',
    });
    await expect(invoiceState(IDS.invoiceTwo)).resolves.toMatchObject({
      amount_paid: '0.00',
      status: 'pending',
    });
  });

  it('serializes concurrent canonical M-Pesa settlements without duplicate allocation', async () => {
    await insertInvoice(IDS.invoiceOne, '100.00');
    await insertPayment({
      amount: '30.00',
      status: 'pending',
      method: 'mpesa',
      reference: 'MPESA-WRITER-ONE',
    });
    const dto: MobileMoneySettlementDto = {
      kind: MobileMoneySettlementKind.FEE,
      provider: MobileMoneySettlementProvider.MPESA,
      payment_id: IDS.paymentOne,
      tenant_id: IDS.tenant,
      provider_reference: 'MPESA-WRITER-ONE',
      processed_at: '2026-08-26T15:00:00.000Z',
      provider_amount: '30.00',
      provider_currency: 'KES',
      metadata: { mpesa_receipt: 'MPESA-WRITER-ONE' },
    };

    const settled = await Promise.allSettled([
      prisma.$transaction((tx) => settleFeePaymentInTransaction(tx, dto)),
      prisma.$transaction((tx) => settleFeePaymentInTransaction(tx, dto)),
    ]);
    expect(settled.every((result) => result.status === 'fulfilled')).toBe(true);
    const outcomes = settled.flatMap((result) =>
      result.status === 'fulfilled' ? [result.value] : [],
    );
    expect(outcomes).toEqual(['settled', 'settled']);
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '30.00',
      balance: '70.00',
      status: 'partial',
    });
    const state = await pool.query<{
      status: string;
      allocations: number;
    }>(
      `SELECT payment.status,
        (SELECT count(*)::int FROM public.payment_allocations allocation
         WHERE allocation.payment_id=payment.id) AS allocations
       FROM public.payments payment WHERE payment.id=$1`,
      [IDS.paymentOne],
    );
    expect(state.rows[0]).toEqual({ status: 'completed', allocations: 1 });
  });

  it('settles a canonical M-Pesa subscription payment and replays without a second effect', async () => {
    await pool.query(
      `INSERT INTO public.subscription_invoices (
         id, tenant_id, invoice_number, amount, total_amount, currency,
         billing_period_start, billing_period_end, due_date, status, line_items
       ) VALUES ($1, $2, 'SUB-WRITER-ONE', 30, 30, 'KES',
         '2026-08-01', '2026-08-31', '2026-08-31', 'pending', '[]'::jsonb)`,
      [IDS.invoiceOne, IDS.tenant],
    );
    await pool.query(
      `INSERT INTO public.subscription_payments (
         id, tenant_id, invoice_id, amount, currency, payment_method,
         payment_reference, status
       ) VALUES ($1, $2, $3, 30, 'KES', 'mpesa',
         'MPESA-SUB-WRITER-ONE', 'pending')`,
      [IDS.paymentOne, IDS.tenant, IDS.invoiceOne],
    );
    const dto: MobileMoneySettlementDto = {
      kind: MobileMoneySettlementKind.SUBSCRIPTION,
      provider: MobileMoneySettlementProvider.MPESA,
      payment_id: IDS.paymentOne,
      tenant_id: IDS.tenant,
      provider_reference: 'MPESA-SUB-WRITER-ONE',
      processed_at: '2026-08-26T15:00:00.000Z',
      provider_amount: '30.00',
      provider_currency: 'KES',
    };

    await expect(
      prisma.$transaction((tx) =>
        settleSubscriptionPaymentInTransaction(tx, dto),
      ),
    ).resolves.toBe('settled');
    await expect(
      prisma.$transaction((tx) =>
        settleSubscriptionPaymentInTransaction(tx, dto),
      ),
    ).resolves.toBe('settled');
    const state = await pool.query<{
      payment_status: string;
      invoice_status: string;
      paid_at: Date | null;
    }>(
      `SELECT payment.status AS payment_status,
        invoice.status AS invoice_status, invoice.paid_at
       FROM public.subscription_payments payment
       JOIN public.subscription_invoices invoice ON invoice.id=payment.invoice_id
       WHERE payment.id=$1 AND payment.tenant_id=$2`,
      [IDS.paymentOne, IDS.tenant],
    );
    expect(state.rows[0]).toMatchObject({
      payment_status: 'completed',
      invoice_status: 'paid',
    });
    expect(state.rows[0].paid_at).toBeInstanceOf(Date);
  });

  it('settles the legacy Daraja status helper through PrismaPg and credits exactly once', async () => {
    await insertInvoice(IDS.invoiceOne, '100.00');
    await insertPayment({
      amount: '20.00',
      status: 'pending',
      method: 'mpesa',
      reference: 'DAR-STATUS-ONE',
    });
    const observed = {
      id: IDS.paymentOne,
      student_id: IDS.student,
      invoice_id: IDS.invoiceOne,
      amount: '20.00',
      currency: 'KES',
      metadata: {},
    };

    await expect(
      settleQueriedMpesaPayment(
        service(),
        IDS.tenant,
        observed,
        'completed',
        '0',
      ),
    ).resolves.toBe(true);
    await expect(
      settleQueriedMpesaPayment(
        service(),
        IDS.tenant,
        observed,
        'completed',
        '0',
      ),
    ).resolves.toBe(false);
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '20.00',
      balance: '80.00',
      status: 'partial',
    });
  });

  it('quarantines provider-confirmed legacy M-Pesa cash without crediting its stale invoice', async () => {
    await insertInvoice(IDS.invoiceOne, '100.00');
    await insertPayment({
      amount: '25.00',
      status: 'pending',
      method: 'mpesa',
      reference: 'DAR-QUARANTINE-ONE',
    });
    const observed = {
      id: IDS.paymentOne,
      student_id: IDS.student,
      invoice_id: IDS.invoiceOne,
      amount: '25.00',
      currency: 'KES',
      metadata: {},
    };

    await expect(
      quarantineProviderConfirmedMpesa(
        service(),
        IDS.tenant,
        observed,
        '0',
        new Error('invoice no longer payable'),
      ),
    ).resolves.toBeInstanceOf(Date);
    await expect(paymentState()).resolves.toMatchObject({
      invoice_id: null,
      status: 'completed',
      metadata: {
        needs_review: true,
        provider_confirmed: true,
        original_invoice_id: IDS.invoiceOne,
        review_reason: 'invoice no longer payable',
      },
    });
    await expect(invoiceState()).resolves.toEqual({
      amount_paid: '0.00',
      balance: '100.00',
      status: 'pending',
    });
  });

  it('runs the complete overpayment creation service and records both exact assets', async () => {
    await insertInvoice(IDS.invoiceOne, '60.00');
    await insertPayment({ amount: '100.00', invoiceId: null });
    const matching = new ReconciliationMatchingService(service());
    const credit = new ReconciliationCreditService(service());
    const engine = new ReconciliationEngineService(service(), matching, credit);

    await expect(
      engine.reconcilePayment(IDS.paymentOne, IDS.tenant),
    ).resolves.toMatchObject({
      status: 'overpayment',
      matched_invoices: [IDS.invoiceOne],
    });
    await expect(invoiceState()).resolves.toMatchObject({
      amount_paid: '60.00',
      status: 'paid',
    });
    const state = await pool.query<{
      status: string;
      metadata: Record<string, unknown>;
      credit_amount: string;
      remaining_balance: string;
      credit_status: string;
    }>(
      `SELECT payment.status, payment.metadata,
        note.amount::text AS credit_amount,
        note.remaining_balance::text AS remaining_balance,
        note.status AS credit_status
       FROM public.payments payment
       JOIN public.credit_notes note
         ON note.id::text=payment.metadata->'overpayment_allocation'->>'credit_note_id'
       WHERE payment.id=$1`,
      [IDS.paymentOne],
    );
    expect(state.rows[0]).toMatchObject({
      status: 'completed',
      credit_amount: '40.00',
      remaining_balance: '40.00',
      credit_status: 'active',
      metadata: {
        invoice_allocations: [{ invoice_id: IDS.invoiceOne, amount: '60.00' }],
        overpayment_allocation: {
          invoice_id: IDS.invoiceOne,
          invoice_amount: '60.00',
          credit_note_amount: '40.00',
        },
      },
    });
  });

  it('reverses an exact overpayment refund across invoice and source credit assets', async () => {
    await insertInvoice(IDS.invoiceOne, '60.00', '60.00');
    await pool.query(
      `INSERT INTO public.credit_notes (
         id, tenant_id, student_id, amount, remaining_balance,
         currency, status
       ) VALUES ($1, $2, $3, 40, 40, 'KES', 'active')`,
      [IDS.creditNote, IDS.tenant, IDS.student],
    );
    const metadata = {
      invoice_allocations: [{ invoice_id: IDS.invoiceOne, amount: '60.00' }],
      overpayment_allocation: {
        invoice_id: IDS.invoiceOne,
        invoice_amount: '60.00',
        credit_note_id: IDS.creditNote,
        credit_note_amount: '40.00',
      },
    };
    await insertPayment({ amount: '100.00', metadata });
    await pool.query(
      `INSERT INTO public.refunds (
         id, tenant_id, payment_id, student_id, amount,
         currency, refund_method, status
       ) VALUES ($1, $2, $3, $4, 20, 'KES', 'cash', 'processed')`,
      [IDS.refund, IDS.tenant, IDS.paymentOne, IDS.student],
    );

    await prisma.$transaction(async (tx) => {
      const payment = await tx.payments.findUniqueOrThrow({
        where: { id: IDS.paymentOne },
        select: {
          id: true,
          amount: true,
          invoice_id: true,
          payment_method: true,
          metadata: true,
        },
      });
      await expect(
        reverseOverpaymentRefund(tx, IDS.tenant, payment, '20.00', IDS.refund),
      ).resolves.toBe(true);
      await expect(
        recordManualRefundOnPayment(tx, IDS.tenant, {
          ...payment,
          status: 'completed',
          invoice_id: payment.invoice_id,
          payment_method: payment.payment_method,
        }),
      ).resolves.toEqual({
        cumulativeAmount: '20.00',
        fullyRefunded: false,
      });
      await lockAndAssertPaymentRelations(tx, {
        tenantId: IDS.tenant,
        paymentId: IDS.paymentOne,
        context: 'Real PostgreSQL overpayment refund final state',
      });
    });

    await expect(invoiceState()).resolves.toMatchObject({
      amount_paid: '48.00',
      status: 'partial',
    });
    const note = await pool.query<{
      remaining_balance: string;
      status: string;
    }>(
      `SELECT remaining_balance::text, status
       FROM public.credit_notes WHERE id=$1`,
      [IDS.creditNote],
    );
    expect(note.rows[0]).toEqual({
      remaining_balance: '32.00',
      status: 'active',
    });
  });

  it('rejects a refund-debited overpayment whose source credit note retains stale whole state', async () => {
    await insertInvoice(IDS.invoiceOne, '60.00', '60.00');
    await pool.query(
      `INSERT INTO public.credit_notes (
         id, tenant_id, student_id, amount, remaining_balance,
         currency, status
       ) VALUES ($1, $2, $3, 40, 40, 'KES', 'active')`,
      [IDS.creditNote, IDS.tenant, IDS.student],
    );
    await insertPayment({
      amount: '100.00',
      metadata: exactOverpaymentMetadata({ refundId: IDS.refund }),
    });
    await pool.query(
      `INSERT INTO public.refunds (
         id, tenant_id, payment_id, student_id, amount,
         currency, refund_method, status
       ) VALUES ($1, $2, $3, $4, 20, 'KES', 'cash', 'processed')`,
      [IDS.refund, IDS.tenant, IDS.paymentOne, IDS.student],
    );

    await expect(
      assertPaymentRelations('stale source credit-note proof'),
    ).rejects.toBeInstanceOf(FinanceRelationIntegrityException);
    await expect(invoiceState()).resolves.toMatchObject({
      amount_paid: '60.00',
      status: 'paid',
    });
    const stale = await pool.query<{
      remaining_balance: string;
      status: string;
    }>(
      `SELECT remaining_balance::text, status
       FROM public.credit_notes WHERE id=$1`,
      [IDS.creditNote],
    );
    expect(stale.rows[0]).toEqual({
      remaining_balance: '40.00',
      status: 'active',
    });

    await pool.query(
      `UPDATE public.credit_notes SET remaining_balance=20, status='active'
       WHERE id=$1 AND tenant_id=$2`,
      [IDS.creditNote, IDS.tenant],
    );
    await expect(
      assertPaymentRelations('exact source credit-note proof'),
    ).resolves.toBeUndefined();
  });

  it('rejects corrupt ordinary-manual keys overlapping an otherwise exact overpayment refund ledger', async () => {
    await insertInvoice(IDS.invoiceOne, '60.00', '60.00');
    await pool.query(
      `INSERT INTO public.credit_notes (
         id, tenant_id, student_id, amount, remaining_balance,
         currency, status
       ) VALUES ($1, $2, $3, 40, 20, 'KES', 'active')`,
      [IDS.creditNote, IDS.tenant, IDS.student],
    );
    await insertPayment({
      amount: '100.00',
      metadata: exactOverpaymentMetadata({
        refundId: IDS.refund,
        corruptOrdinaryManualState: true,
      }),
    });
    await pool.query(
      `INSERT INTO public.refunds (
         id, tenant_id, payment_id, student_id, amount,
         currency, refund_method, status
       ) VALUES ($1, $2, $3, $4, 20, 'KES', 'cash', 'processed')`,
      [IDS.refund, IDS.tenant, IDS.paymentOne, IDS.student],
    );

    await expect(
      assertPaymentRelations('overlapping manual-state proof'),
    ).rejects.toBeInstanceOf(FinanceRelationIntegrityException);
    await expect(paymentState()).resolves.toMatchObject({
      status: 'completed',
      metadata: {
        manual_refund_version: 'garbage',
        manual_refunded_amount: '20.00',
      },
    });
    await expect(invoiceState()).resolves.toMatchObject({
      amount_paid: '60.00',
      status: 'paid',
    });
  });

  it('rejects same-tenant source-credit claims but ignores a cross-tenant metadata lookalike', async () => {
    await insertInvoice(IDS.invoiceOne, '60.00', '60.00');
    await pool.query(
      `INSERT INTO public.credit_notes (
         id, tenant_id, student_id, amount, remaining_balance,
         currency, status
       ) VALUES ($1, $2, $3, 40, 40, 'KES', 'active')`,
      [IDS.creditNote, IDS.tenant, IDS.student],
    );
    await insertPayment({
      amount: '100.00',
      metadata: exactOverpaymentMetadata(),
    });
    await insertPayment({
      id: IDS.paymentTwo,
      amount: '10.00',
      invoiceId: null,
      metadata: {
        overpayment_allocation: { credit_note_id: IDS.creditNote },
      },
    });

    await expect(
      assertPaymentRelations('same-tenant duplicate source-credit proof'),
    ).rejects.toBeInstanceOf(FinanceRelationIntegrityException);
    await pool.query('DELETE FROM public.payments WHERE id=$1', [
      IDS.paymentTwo,
    ]);
    await pool.query(
      `INSERT INTO public.tenants (
         id, name, type, slug, country_code, timezone, currency
       ) VALUES ($1, 'Other Writer Proof', 'school', 'writer-proof-two',
         'KE', 'Africa/Nairobi', 'KES')`,
      [IDS.tenantTwo],
    );
    // The school-authorization topology requires each non-group organization to
    // carry exactly one schools profile, created in the same statement.
    await pool.query(
      `WITH org AS (
         INSERT INTO public.organizations (id, tenant_id, name, type)
         VALUES ($1, $2, 'Other Writer School', 'school') RETURNING id
       )
       INSERT INTO public.schools (tenant_id, organization_id, name)
       SELECT $2, id, 'Other Writer School' FROM org`,
      [IDS.organizationTwo, IDS.tenantTwo],
    );
    await pool.query(
      `INSERT INTO public.students (
         id, tenant_id, organization_id, admission_number, first_name,
         last_name, date_of_birth, gender, enrollment_date
       ) VALUES ($1, $2, $3, 'WRITER-2', 'Binta', 'Diallo',
         '2013-01-01', 'female', '2026-01-01')`,
      [IDS.studentTwo, IDS.tenantTwo, IDS.organizationTwo],
    );
    await pool.query(
      `INSERT INTO public.payments (
         id, tenant_id, organization_id, receipt_number, student_id,
         invoice_id, amount, payment_method, payment_reference,
         payment_date, status, metadata, currency
       ) VALUES ($1, $2, $3, 'REC-CROSS-TENANT', $4, NULL, 10,
         'cash', 'REF-CROSS-TENANT', '2026-08-20', 'completed',
         $5::jsonb, 'KES')`,
      [
        IDS.paymentTwo,
        IDS.tenantTwo,
        IDS.organizationTwo,
        IDS.studentTwo,
        JSON.stringify({
          overpayment_allocation: { credit_note_id: IDS.creditNote },
        }),
      ],
    );

    await expect(
      assertPaymentRelations('cross-tenant source-credit lookalike proof'),
    ).resolves.toBeUndefined();
  });

  it('corrects an overpayment atomically and refuses to recredit its destroyed source assets', async () => {
    await insertInvoice(IDS.invoiceOne, '60.00', '60.00');
    await pool.query(
      `INSERT INTO public.credit_notes (
         id, tenant_id, student_id, amount, remaining_balance,
         currency, status
       ) VALUES ($1, $2, $3, 40, 40, 'KES', 'active')`,
      [IDS.creditNote, IDS.tenant, IDS.student],
    );
    await insertPayment({
      amount: '100.00',
      metadata: {
        invoice_allocations: [{ invoice_id: IDS.invoiceOne, amount: '60.00' }],
        overpayment_allocation: {
          invoice_id: IDS.invoiceOne,
          invoice_amount: '60.00',
          credit_note_id: IDS.creditNote,
          credit_note_amount: '40.00',
        },
      },
    });

    await expect(
      prisma.$transaction((tx) =>
        applyPaymentUpdate(tx, IDS.tenant, IDS.paymentOne, {
          status: 'failed',
        }),
      ),
    ).resolves.toMatchObject({ status: 'failed' });
    await expect(invoiceState()).resolves.toMatchObject({
      amount_paid: '0.00',
      status: 'pending',
    });
    const note = await pool.query<{
      remaining_balance: string;
      status: string;
    }>(
      `SELECT remaining_balance::text, status
       FROM public.credit_notes WHERE id=$1`,
      [IDS.creditNote],
    );
    expect(note.rows[0]).toEqual({
      remaining_balance: '0.00',
      status: 'used',
    });

    await expect(
      prisma.$transaction((tx) =>
        applyPaymentUpdate(tx, IDS.tenant, IDS.paymentOne, {
          status: 'completed',
        }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(paymentState()).resolves.toMatchObject({ status: 'failed' });
    await expect(invoiceState()).resolves.toMatchObject({
      amount_paid: '0.00',
    });
  });

  it('reverses and recredits an ordinary payment through the canonical update helper', async () => {
    await insertInvoice(IDS.invoiceOne, '100.00', '40.00');
    await insertPayment({ amount: '40.00' });

    await expect(
      prisma.$transaction((tx) =>
        applyPaymentUpdate(tx, IDS.tenant, IDS.paymentOne, {
          status: 'failed',
        }),
      ),
    ).resolves.toMatchObject({ status: 'failed' });
    await expect(invoiceState()).resolves.toMatchObject({
      amount_paid: '0.00',
      status: 'pending',
    });
    await expect(
      prisma.$transaction((tx) =>
        applyPaymentUpdate(tx, IDS.tenant, IDS.paymentOne, {
          status: 'completed',
        }),
      ),
    ).resolves.toMatchObject({ status: 'completed' });
    await expect(invoiceState()).resolves.toMatchObject({
      amount_paid: '40.00',
      status: 'partial',
    });
  });

  it('reverses an ordinary direct refund against PostgreSQL exact money state', async () => {
    await insertInvoice(IDS.invoiceOne, '100.00', '40.00');
    await insertPayment({ amount: '40.00' });
    await pool.query(
      `INSERT INTO public.refunds (
         id, tenant_id, payment_id, student_id, amount,
         currency, refund_method, status
       ) VALUES ($1, $2, $3, $4, 10, 'KES', 'cash', 'processed')`,
      [IDS.refund, IDS.tenant, IDS.paymentOne, IDS.student],
    );

    await prisma.$transaction(async (tx) => {
      const payment = await tx.payments.findUniqueOrThrow({
        where: { id: IDS.paymentOne },
        select: {
          id: true,
          amount: true,
          invoice_id: true,
          payment_method: true,
          metadata: true,
        },
      });
      await expect(
        reverseRefundAcrossAllocations(
          tx,
          IDS.tenant,
          payment,
          '10.00',
          IDS.refund,
        ),
      ).resolves.toBe(true);
      await tx.payments.update({
        where: { id: IDS.paymentOne },
        data: { metadata: payment.metadata as Prisma.InputJsonValue },
      });
      await lockAndAssertPaymentRelations(tx, {
        tenantId: IDS.tenant,
        paymentId: IDS.paymentOne,
        context: 'Real PostgreSQL ordinary refund final state',
      });
    });
    await expect(invoiceState()).resolves.toMatchObject({
      amount_paid: '30.00',
      status: 'partial',
    });
    await expect(paymentState()).resolves.toMatchObject({
      metadata: {
        manual_refund_version: 'v1',
        manual_refund_representation: 'direct_v1',
        manual_refunded_amount: '10.00',
        manual_refund_allocations: [
          { invoice_id: IDS.invoiceOne, amount: '10.00' },
        ],
      },
    });
  });

  it('reserves, persists, and replays one Stripe refund operation durably', async () => {
    await insertInvoice(IDS.invoiceOne, '100.00', '100.00');
    await insertPayment({
      amount: '100.00',
      method: 'stripe',
      reference: 'pi_writer_one',
      metadata: {
        stripe_financial_version: 'v1',
        stripe_event_id: 'evt_writer_one',
        stripe_original_amount: '100.00',
        refunded_amount: '0.00',
        stripe_disputed_amount: '0.00',
        stripe_financial_state: 'completed',
      },
    });
    await pool.query(
      `INSERT INTO public.payment_allocations (
         tenant_id, payment_id, invoice_id, amount
       ) VALUES ($1, $2, $3, 100)`,
      [IDS.tenant, IDS.paymentOne, IDS.invoiceOne],
    );

    const reservation = await reserveStripeRefundOperation(service(), {
      tenantId: IDS.tenant,
      paymentId: IDS.paymentOne,
      paymentIntentId: 'pi_writer_one',
      operationId: IDS.operation,
      requestedAmount: '25.00',
      currency: 'KES',
    });
    expect(reservation.record).toMatchObject({
      operation_id: IDS.operation,
      reserved_amount: '25.00',
      baseline_refunded_amount: '0.00',
    });
    await persistStripeRefundOperationResult(service(), reservation, {
      success: true,
      refund_id: 're_writer_one',
      status: 'completed',
    });
    const replay = await reserveStripeRefundOperation(service(), {
      tenantId: IDS.tenant,
      paymentId: IDS.paymentOne,
      paymentIntentId: 'pi_writer_one',
      operationId: IDS.operation,
      requestedAmount: '25.00',
      currency: 'KES',
    });
    expect(replay.replayResult).toEqual({
      success: true,
      refund_id: 're_writer_one',
      status: 'completed',
    });
    const reservations = await pool.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM public.idempotency_keys
       WHERE tenant_id=$1 AND path=$2`,
      [IDS.tenant, `/finance/stripe-refund/${IDS.paymentOne}`],
    );
    expect(reservations.rows[0].count).toBe(1);
  });
});
