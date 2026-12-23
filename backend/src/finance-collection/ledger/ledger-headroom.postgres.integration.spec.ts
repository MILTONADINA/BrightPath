import '../../../test/support/api-replay-env.setup';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { defer, lastValueFrom } from 'rxjs';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { FinanceLedgerAllocationController } from './ledger-allocation.controller';
import type { PrismaService } from '../../prisma/prisma.service';
import type { FinanceAdjustmentsPrincipal } from '../../finance-adjustments/finance-adjustments-admission.guard';
import { FinanceSettlementsService } from '../../finance-adjustments/finance-settlements.service';
import type { FinanceAdjustmentsRecordSettlementDto } from '../../finance-adjustments/dto/finance-adjustments-settlement.dto';
import { FinanceLedgerAllocationService } from './ledger-allocation.service';
import { FinanceLedgerReversalService } from './ledger-reversal.service';
import {
  reserveEntitlementBeforeDispatch,
  UnresolvedPayoutEntitlementReserver,
} from '../../finance/provider-operation-reservation.helper';
import type {
  EffectRow,
  IntentRow,
} from '../../finance/provider-operation-store.helper';
import { reserveInvoicePaymentAttempt } from '../../finance/pending-payment-idempotency.helper';
import { writeoffHeadroom } from '../../record-boundaries/finance/finance-writeoff-headroom.helper';
import { ROLE_CAPABILITIES } from '../../auth/role-grants/first-school-role.catalogue';

/**
 * PREFLIGHT G4.4 (docs/release/V1_PREFLIGHT_EVIDENCE.md): exact money, per-row
 * currency and conserved settlement headroom for the V1 manual-money chain
 * BP-FIN-MANUAL-SETTLEMENT-001 -> BP-PAYMENT-ALLOCATE-001 ->
 * BP-PAYMENT-REVERSAL-001, executed by the production services against the
 * applied migration chain on real PostgreSQL 17 with independent pooled
 * connections. The in-memory ledger store serialises every transaction by
 * construction, so it cannot show that the tenant finance writer lock and the
 * deferred `ledger_assert_headroom` trigger are what conserve value; this
 * suite can, and no Prisma delegate is mocked.
 *
 * It needs the same dedicated local database as the finance writer proof
 * (R124_WRITER_POSTGRES_URL, a brightpath_r124_lock_* database prepared by
 * scripts/run-r124-finance-postgres-regression.sh); without it, it fails
 * closed through the admission case below.
 */
const n12 = (n: number) => String(n).padStart(12, '0');
const ref = (group: number, n: number) =>
  `${String(group).repeat(8)}-0000-4000-8000-${n12(n)}`;
const IDS = {
  tenant: ref(1, 441),
  school: ref(2, 441),
  otherSchool: ref(2, 442),
  profile: ref(3, 441),
  preparer: ref(3, 441),
  approver: ref(3, 442),
  staff: ref(3, 443),
  student: ref(4, 441),
  guardian: ref(5, 441),
  year: ref(6, 441),
  term: ref(7, 441),
};
const obligation = (n: number) => ref(8, n);
const intent = (n: number) => ref(9, n);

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

const db = () => prisma as never as PrismaService;
const scope = { tenantWide: false, organizationIds: [IDS.school] };
const principal: FinanceAdjustmentsPrincipal = {
  tenantId: IDS.tenant,
  organizationId: IDS.school,
  actorId: IDS.preparer,
  operationId: 'finance.settlement.record_manual',
  authoritySnapshot: {
    tenantId: IDS.tenant,
    principalId: IDS.preparer,
    tenantGeneration: 1n,
    principalGeneration: 1n,
  },
};

async function resetFixture(): Promise<void> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query("SET LOCAL lock_timeout='15s'");
    // Disposable proof database: skip the append-only guards for the reset
    // only, inside this transaction.
    await c.query("SET LOCAL session_replication_role = 'replica'");
    await c.query(`TRUNCATE TABLE
      public.ledger_allocations, public.ledger_adjustments,
      public.collection_settlements, public.ledger_settlements,
      public.audit_logs, public.invoices, public.student_guardians,
      public.guardians, public.students, public.terms,
      public.academic_years, public.profiles, public.users,
      public.schools, public.organizations, public.tenants CASCADE`);
    await c.query('TRUNCATE TABLE auth.users CASCADE');
    await c.query('INSERT INTO auth.users (id) VALUES ($1)', [IDS.profile]);
    await c.query(
      `INSERT INTO public.tenants (id, name, type, slug, country_code, timezone, currency)
       VALUES ($1, 'Ledger Proof', 'school', 'ledger-proof', 'KE', 'Africa/Nairobi', 'KES')`,
      [IDS.tenant],
    );
    for (const org of [IDS.school, IDS.otherSchool]) {
      await c.query(
        `WITH org AS (
           INSERT INTO public.organizations (id, tenant_id, name, type)
           VALUES ($1, $2, 'Ledger Proof School', 'school') RETURNING id)
         INSERT INTO public.schools (tenant_id, organization_id, name)
         SELECT $2, id, 'Ledger Proof School' FROM org`,
        [org, IDS.tenant],
      );
    }
    await c.query(
      `INSERT INTO public.users (id, tenant_id, email, first_name, last_name)
       VALUES ($1, $2, 'ada.ledger@example.test', 'Ada', 'Ledger')`,
      [IDS.preparer, IDS.tenant],
    );
    await c.query(
      `INSERT INTO public.staff (id, tenant_id, organization_id, user_id,
         staff_number, employee_type, designation, gender, phone, hire_date, employment_status)
       VALUES ($1, $2, $3, $4, 'LEDGER-STAFF-1', 'administrative', 'Cash custodian',
         'other', '+254****0000', '2026-01-01', 'active')`,
      [IDS.staff, IDS.tenant, IDS.school, IDS.preparer],
    );
    // Legitimate authority supplied by the admission boundary in production.
    await c.query(
      `INSERT INTO public.authority_generations
        (tenant_id, subject_kind, subject_id, generation, last_reason)
       VALUES ($1, 'tenant', $1, 1, 'TENANT_RESTRICTION'), ($1, 'principal', $2, 1, 'ROLE')`,
      [IDS.tenant, IDS.preparer],
    );
    await c.query(
      `INSERT INTO public.access_grants
        (tenant_id, scope_kind, organization_id, principal_id, operations,
         effective_from, status, role, granted_by, intent_id, request_digest, grant_key)
       VALUES ($1, 'SCHOOL', $2, $3, $4, '2026-01-01', 'ACTIVE', 'finance_preparer', $5, $6, $7, $8)`,
      [
        IDS.tenant,
        IDS.school,
        IDS.preparer,
        [...ROLE_CAPABILITIES.finance_preparer],
        IDS.approver,
        intent(900),
        '0'.repeat(64),
        'ledger-proof-current-grant',
      ],
    );
    await c.query(
      `INSERT INTO public.profiles (id, tenant_id, organization_id, full_name, email)
       VALUES ($1, $2, $3, 'Ada Ledger', 'ada.ledger@example.test')`,
      [IDS.profile, IDS.tenant, IDS.school],
    );
    await c.query(
      `INSERT INTO public.academic_years (id, tenant_id, name, start_date, end_date, status)
       VALUES ($1, $2, '2026', '2026-01-01', '2026-12-31', 'active')`,
      [IDS.year, IDS.tenant],
    );
    await c.query(
      `INSERT INTO public.terms (id, tenant_id, academic_year_id, name, number, start_date, end_date)
       VALUES ($1, $2, $3, 'Term 1', 1, '2026-01-01', '2026-04-30')`,
      [IDS.term, IDS.tenant, IDS.year],
    );
    await c.query(
      `INSERT INTO public.students (id, tenant_id, organization_id, profile_id,
         admission_number, first_name, last_name, date_of_birth, gender, enrollment_date)
       VALUES ($1, $2, $3, $4, 'LEDGER-1', 'Ada', 'Okafor', '2014-01-01', 'female', '2026-01-01')`,
      [IDS.student, IDS.tenant, IDS.school, IDS.profile],
    );
    await c.query(
      `INSERT INTO public.guardians (id, tenant_id, first_name, last_name, phone_primary)
       VALUES ($1, $2, 'Grace', 'Okafor', '+254700000000')`,
      [IDS.guardian, IDS.tenant],
    );
    await c.query(
      `INSERT INTO public.student_guardians (tenant_id, student_id, guardian_id, relationship)
       VALUES ($1, $2, $3, 'mother')`,
      [IDS.tenant, IDS.student, IDS.guardian],
    );
    await c.query('COMMIT');
  } catch (error) {
    await c.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    c.release();
  }
}

async function insertObligation(id: string, total: string, currency = 'KES') {
  await pool.query(
    `INSERT INTO public.invoices (id, tenant_id, organization_id, invoice_number,
       student_id, academic_year_id, term_id, issue_date, due_date, subtotal,
       discount_amount, total_amount, amount_paid, balance, status, created_by, currency)
     VALUES ($1, $2, $3, $4, $5, $6, $7, '2026-08-01', '2026-12-31', $8::numeric,
       0, $8::numeric, 0, $8::numeric, 'pending', $9, $10)`,
    [
      id,
      IDS.tenant,
      IDS.school,
      `INV-${id.slice(-6)}`,
      IDS.student,
      IDS.year,
      IDS.term,
      total,
      IDS.preparer,
      currency,
    ],
  );
}

function settlementBody(
  n: number,
  amount: string,
  currency = 'KES',
): FinanceAdjustmentsRecordSettlementDto {
  return {
    intent_id: intent(n),
    kind: 'cash',
    reference_namespace: 'cash_receipt',
    reference: `RCPT-${n}`,
    student_id: IDS.student,
    payer_ref: IDS.guardian,
    captured_on: '2026-08-20',
    amount,
    currency,
    custody_evidence_ref: `custody-${n}`,
    custody_holder_id: IDS.staff,
  } as FinanceAdjustmentsRecordSettlementDto;
}

async function recordSettlement(n: number, amount: string, currency = 'KES') {
  return new FinanceSettlementsService(db()).record(
    principal,
    settlementBody(n, amount, currency),
  );
}

function allocate(
  settlementId: string,
  n: number,
  lines: Array<[string, string]>,
  currency = 'KES',
) {
  return new FinanceLedgerAllocationService(db()).allocate(
    settlementId,
    IDS.tenant,
    scope,
    IDS.preparer,
    {
      intent_id: intent(n),
      currency,
      lines: lines.map(([obligation_id, amount]) => ({
        obligation_id,
        amount,
      })),
    },
  );
}

/**
 * B65-C2/C3: commit an 80.00 aid fact against an obligation and N provider
 * intents of 15.00. FK-checked parents outside this proof (aid decision,
 * provider decision) are skipped with replica role on this one connection;
 * the reservation insert itself runs under the real constraints.
 */
async function seedAidAndIntents(
  obligationId: string,
  count: number,
): Promise<Array<{ intent: IntentRow; effect: EffectRow }>> {
  const c = await pool.connect();
  const rows: Array<{ intent: IntentRow; effect: EffectRow }> = [];
  try {
    await c.query('BEGIN');
    await c.query("SET LOCAL session_replication_role = 'replica'");
    await c.query(
      `INSERT INTO public.aid_credits (tenant_id, organization_id, decision_id,
         obligation_id, amount_minor, currency, applied_by, intent_id, request_digest)
       VALUES ($1, $2, $3, $4, 8000, 'KES', $5, $6, $7)`,
      [
        IDS.tenant,
        IDS.school,
        ref(7, 900),
        obligationId,
        IDS.preparer,
        ref(7, 901),
        'a'.repeat(64),
      ],
    );
    for (let i = 0; i < count; i += 1) {
      const intentRow = await c.query<IntentRow>(
        `INSERT INTO public.operation_intents (tenant_id, organization_id, operation,
           intent_id, input_digest, state, decision_id, provider, account_ref,
           environment, country, amount_minor, currency, payer_id, obligation_ref,
           requested_by)
         VALUES ($1, $2, 'PROMPT', $3, $4, 'REQUESTED', $5, 'mpesa', $8,
           'SANDBOX', 'KE', 1500, 'KES', $6, $7, $6) RETURNING *`,
        [
          IDS.tenant,
          IDS.school,
          ref(7, 910 + i),
          'b'.repeat(64),
          ref(7, 920),
          IDS.preparer,
          obligationId,
          `acct-${i}`,
        ],
      );
      const effectRow = await c.query<EffectRow>(
        `INSERT INTO public.operation_effects (tenant_id, organization_id, intent_ref, state)
         VALUES ($1, $2, $3, 'REQUESTED') RETURNING *`,
        [IDS.tenant, IDS.school, intentRow.rows[0].id],
      );
      rows.push({ intent: intentRow.rows[0], effect: effectRow.rows[0] });
    }
    await c.query('COMMIT');
  } catch (error) {
    await c.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    c.release();
  }
  return rows;
}

async function ledgerTotals(settlementId: string) {
  const r = await pool.query<{ net: string; rows: string; audits: string }>(
    `SELECT
       COALESCE(SUM(CASE WHEN kind = 'allocate' THEN amount ELSE -amount END), 0)::numeric(15,2)::text AS net,
       COUNT(*)::text AS rows,
       (SELECT COUNT(*) FROM public.audit_logs
         WHERE tenant_id = $2 AND action = 'finance.settlement.allocated')::text AS audits
     FROM public.ledger_allocations WHERE settlement_id = $1 AND tenant_id = $2`,
    [settlementId, IDS.tenant],
  );
  return r.rows[0];
}

const HEADROOM_TRIGGERS: ReadonlyArray<[table: string, trigger: string]> = [
  ['ledger_allocations', 'trg_ledger_allocations_headroom'],
  ['ledger_adjustments', 'trg_ledger_adjustments_headroom'],
];

/**
 * Toggle the deferred headroom backstops, returning their prior states, so a
 * case can show the tenant finance writer lock alone conserves value.
 */
async function setHeadroomTriggers(
  enabled: boolean | readonly boolean[],
): Promise<boolean[]> {
  const prior: boolean[] = [];
  for (const [i, [table, trigger]] of HEADROOM_TRIGGERS.entries()) {
    const before = await pool.query<{ on: boolean }>(
      `SELECT tgenabled <> 'D' AS on FROM pg_trigger
        WHERE tgrelid = $1::regclass AND tgname = $2`,
      [`public.${table}`, trigger],
    );
    prior.push(before.rows[0].on);
    const on = typeof enabled === 'boolean' ? enabled : enabled[i];
    await pool.query(
      `ALTER TABLE public.${table} ${on ? 'ENABLE' : 'DISABLE'} TRIGGER ${trigger}`,
    );
  }
  return prior;
}

/** Run `effect` with both deferred headroom backstops disabled. */
async function withoutHeadroomTriggers<T>(
  effect: () => Promise<T>,
): Promise<T> {
  const prior = await setHeadroomTriggers(false);
  try {
    return await effect();
  } finally {
    await setHeadroomTriggers(prior);
  }
}

if (!process.env.R124_WRITER_POSTGRES_URL) {
  describe('G4.4 ledger headroom PostgreSQL harness admission', () => {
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

describePg(
  'G4.4 manual money conserves exact headroom on real PostgreSQL',
  () => {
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
      expect(
        Math.trunc(Number(version.rows[0].server_version_num) / 10000),
      ).toBe(17);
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

    it('BP-FIN-MANUAL-SETTLEMENT-001 records exact strings with the row currency and one same-id collection fact', async () => {
      const kes = await recordSettlement(1, '1000.10');
      const ugx = await recordSettlement(2, '50000', 'UGX');
      expect(kes.money).toEqual({
        amount: '1000.10',
        amount_minor: '100010',
        currency: 'KES',
        exponent: 2,
      });
      expect(ugx.money).toEqual({
        amount: '50000',
        amount_minor: '50000',
        currency: 'UGX',
        exponent: 0,
      });
      const wire = JSON.parse(JSON.stringify(kes)) as Record<
        string,
        Record<string, unknown>
      >;
      expect(typeof wire.money.amount).toBe('string');
      expect(typeof wire.unallocated.amount).toBe('string');
      const facts = await pool.query<{
        id: string;
        amount: string;
        currency: string;
        minor: string;
      }>(
        `SELECT c.id, c.amount::text AS amount, c.currency, l.amount_minor::text AS minor
         FROM public.collection_settlements c
         JOIN public.ledger_settlements l ON l.id = c.id AND l.tenant_id = c.tenant_id
        WHERE c.tenant_id = $1 ORDER BY c.currency`,
        [IDS.tenant],
      );
      expect(facts.rows).toEqual([
        { id: kes.id, amount: '1000.10', currency: 'KES', minor: '100010' },
        { id: ugx.id, amount: '50000.00', currency: 'UGX', minor: '50000' },
      ]);
      // A replay of the same intent is the same fact, never a second one.
      const replay = await recordSettlement(1, '1000.10');
      expect(replay).toMatchObject({ id: kes.id, replayed: true });
      const count = await pool.query<{ n: string }>(
        'SELECT COUNT(*)::text AS n FROM public.collection_settlements WHERE tenant_id = $1',
        [IDS.tenant],
      );
      expect(count.rows[0].n).toBe('2');
    });

    it('R3-money-01 sequential keyed allocation replays the original result with one durable money and audit effect', async () => {
      const s = await recordSettlement(10, '100.00');
      await insertObligation(obligation(1), '100.00');
      const body = {
        intent_id: intent(81),
        currency: 'KES',
        lines: [{ obligation_id: obligation(1), amount: '30.00' }],
      };
      const request = {
        method: 'POST',
        path: `/finance/settlements/${s.id}/allocations`,
        headers: { 'idempotency-key': 'idem-0001' },
        user: { sub: IDS.preparer, tenant_id: IDS.tenant },
        organizationScope: scope,
        body,
        params: { id: s.id },
        query: {},
      };
      const context = new ExecutionContextHost(
        [request],
        FinanceLedgerAllocationController,
        FinanceLedgerAllocationController.prototype.allocate,
      );
      const controller = new FinanceLedgerAllocationController(
        new FinanceLedgerAllocationService(db()),
      );
      let executions = 0;
      const invoke = () =>
        lastValueFrom(
          new IdempotencyInterceptor(db()).intercept(context, {
            handle: () =>
              defer(() => {
                executions += 1;
                return controller.allocate(s.id, body, request);
              }),
          }),
        );
      const invoice = () =>
        pool.query(
          'SELECT amount_paid::text, balance::text, status FROM public.invoices WHERE tenant_id = $1 AND id = $2',
          [IDS.tenant, obligation(1)],
        );
      const before = (await invoice()).rows;
      const first = await invoke();
      expect(first).toMatchObject({ replayed: false });
      expect(await ledgerTotals(s.id)).toEqual({
        net: '30.00',
        rows: '1',
        audits: '1',
      });
      const replay = await invoke();
      // Assert effects before the marker so the failing-first run answers
      // whether the incorrect flag hid a duplicate allocation.
      expect(executions).toBe(1);
      expect(await ledgerTotals(s.id)).toEqual({
        net: '30.00',
        rows: '1',
        audits: '1',
      });
      expect((await invoice()).rows).toEqual(before);
      expect(replay).toEqual({ ...first, replayed: true });
      const cached = await pool.query<{ body: unknown }>(
        `SELECT response->'response' AS body FROM public.idempotency_keys
         WHERE tenant_id = $1 AND path = $2`,
        [IDS.tenant, request.path],
      );
      expect(cached.rows).toEqual([{ body: first }]);
      request.body = {
        ...body,
        lines: [{ ...body.lines[0], amount: '31.00' }],
      };
      await expect(invoke()).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
      request.body = body;
      request.headers['idempotency-key'] = 'idem-0002';
      expect(await invoke()).toEqual({ ...first, replayed: true });
      expect(executions).toBe(2);
      const intentReplay = await controller.allocate(s.id, body, request);
      expect(intentReplay).toEqual({ ...first, replayed: true });
      expect(await ledgerTotals(s.id)).toEqual({
        net: '30.00',
        rows: '1',
        audits: '1',
      });
    });

    it('BP-PAYMENT-ALLOCATE-001 concurrent sessions never exceed settlement headroom, even with the deferred backstop disabled', async () => {
      const s = await recordSettlement(3, '1000.00');
      for (let i = 1; i <= 6; i += 1)
        await insertObligation(obligation(i), '1000.00');
      // The tenant finance writer lock alone must conserve value here.
      const results = await withoutHeadroomTriggers(() =>
        Promise.allSettled(
          [1, 2, 3, 4, 5, 6].map((i) =>
            allocate(s.id, 10 + i, [[obligation(i), '300.00']]),
          ),
        ),
      );
      const won = results.filter((r) => r.status === 'fulfilled');
      const lost = results.filter(
        (r): r is PromiseRejectedResult => r.status === 'rejected',
      );
      expect(won).toHaveLength(3);
      expect(lost).toHaveLength(3);
      for (const l of lost)
        expect(l.reason).toMatchObject({ code: 'FINANCE.HEADROOM.EXCEEDED' });
      expect(await ledgerTotals(s.id)).toEqual({
        net: '900.00',
        rows: '3',
        audits: '3',
      });
      const read = await new FinanceSettlementsService(db()).get(
        principal,
        s.id,
      );
      expect(read.unallocated).toMatchObject({
        amount: '100.00',
        currency: 'KES',
      });
    });

    it('BP-PAYMENT-ALLOCATE-001 concurrent sessions on one obligation conserve its headroom', async () => {
      const s = await recordSettlement(4, '5000.00');
      await insertObligation(obligation(1), '1000.00');
      const results = await Promise.allSettled(
        [1, 2, 3, 4].map((i) =>
          allocate(s.id, 20 + i, [[obligation(1), '400.00']]),
        ),
      );
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(2);
      const used = await pool.query<{ total: string }>(
        `SELECT SUM(amount)::text AS total FROM public.ledger_allocations
        WHERE obligation_id = $1 AND tenant_id = $2`,
        [obligation(1), IDS.tenant],
      );
      expect(used.rows[0].total).toBe('800.00');
    });

    it('exact decimal: 0.10 + 0.20 fills a 0.30 settlement exactly and the remainder is "0.00"', async () => {
      const s = await recordSettlement(5, '0.30');
      await insertObligation(obligation(1), '1.00');
      await insertObligation(obligation(2), '1.00');
      const out = await allocate(s.id, 31, [
        [obligation(1), '0.10'],
        [obligation(2), '0.20'],
      ]);
      expect(out.settlement).toMatchObject({
        amount: '0.30',
        allocated: '0.30',
        unallocated: '0.00',
      });
      expect(out.allocations.map((a) => a.amount)).toEqual(['0.10', '0.20']);
      expect(await ledgerTotals(s.id)).toMatchObject({
        net: '0.30',
        rows: '2',
      });
    });

    it('per-row currency: a UGX settlement never allocates to a KES obligation, and nothing is written', async () => {
      const s = await recordSettlement(6, '5000', 'UGX');
      await insertObligation(obligation(1), '1000.00', 'KES');
      await expect(
        allocate(s.id, 41, [[obligation(1), '100.00']], 'UGX'),
      ).rejects.toMatchObject({
        code: 'FINANCE.CURRENCY.MISMATCH',
      });
      await expect(
        allocate(s.id, 42, [[obligation(1), '100.00']], 'KES'),
      ).rejects.toMatchObject({
        code: 'FINANCE.CURRENCY.MISMATCH',
      });
      expect(await ledgerTotals(s.id)).toMatchObject({
        net: '0.00',
        rows: '0',
      });
    });

    it('the deferred headroom trigger refuses a direct over-allocation and a cross-currency row at COMMIT', async () => {
      const s = await recordSettlement(7, '100.00');
      await insertObligation(obligation(1), '1000.00');
      await insertObligation(obligation(2), '1000.00', 'UGX');
      const write = async (
        obl: string,
        amount: string,
        currency: string,
        n: number,
      ) => {
        const c = await pool.connect();
        try {
          await c.query('BEGIN');
          await c.query(
            `INSERT INTO public.ledger_allocations (tenant_id, organization_id, settlement_id,
             obligation_id, student_id, kind, amount, currency, intent_id, semantic_digest, allocated_by)
           VALUES ($1, $2, $3, $4, $5, 'allocate', $6::numeric, $7, $8, $9, $10)`,
            [
              IDS.tenant,
              IDS.school,
              s.id,
              obl,
              IDS.student,
              amount,
              currency,
              intent(n),
              'a'.repeat(64),
              IDS.preparer,
            ],
          );
          await c.query('COMMIT');
          return 'committed';
        } catch (error) {
          await c.query('ROLLBACK').catch(() => undefined);
          return String((error as Error).message);
        } finally {
          c.release();
        }
      };
      expect(await write(obligation(1), '100.01', 'KES', 51)).toBe(
        'settlement headroom exceeded',
      );
      expect(await write(obligation(2), '10.00', 'UGX', 52)).toBe(
        'ledger currency differs from the settlement currency',
      );
      expect(await ledgerTotals(s.id)).toMatchObject({
        net: '0.00',
        rows: '0',
      });
    });

    it('BP-PAYMENT-REVERSAL-001 concurrent reversal requests never reserve more than the settlement, even with the deferred backstops disabled', async () => {
      const s = await recordSettlement(9, '1000.00');
      const reversals = new FinanceLedgerReversalService(db());
      const results = await withoutHeadroomTriggers(() =>
        Promise.allSettled(
          [1, 2, 3, 4].map((i) =>
            reversals.request(IDS.tenant, scope, IDS.preparer, {
              intent_id: intent(70 + i),
              settlement_id: s.id,
              amount: '400.00',
              currency: 'KES',
              reason: 'Transfer returned by the bank',
            }),
          ),
        ),
      );
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(2);
      const reserved = await pool.query<{ total: string; audits: string }>(
        `SELECT SUM(amount)::text AS total,
         (SELECT COUNT(*) FROM public.audit_logs WHERE tenant_id = $2
           AND action = 'finance.reversal.requested')::text AS audits
         FROM public.ledger_adjustments
        WHERE settlement_id = $1 AND tenant_id = $2 AND kind = 'reversal'`,
        [s.id, IDS.tenant],
      );
      expect(reserved.rows[0]).toEqual({ total: '800.00', audits: '2' });
    });

    it('BP-PAYMENT-REVERSAL-001 racing a reversal and an allocation never share headroom, even with the deferred backstops disabled', async () => {
      const s = await recordSettlement(8, '1000.00');
      await insertObligation(obligation(1), '1000.00');
      const reversals = new FinanceLedgerReversalService(db());
      // Both writers take the tenant finance writer lock; with the deferred
      // backstops off, that lock alone must keep them from sharing headroom.
      const [rev, alloc] = await withoutHeadroomTriggers(() =>
        Promise.allSettled([
          reversals.request(IDS.tenant, scope, IDS.preparer, {
            intent_id: intent(61),
            settlement_id: s.id,
            amount: '700.00',
            currency: 'KES',
            reason: 'Cheque dishonoured by the bank',
          }),
          allocate(s.id, 62, [[obligation(1), '700.00']]),
        ]),
      );
      const fulfilled = [rev, alloc].filter((r) => r.status === 'fulfilled');
      expect(fulfilled).toHaveLength(1);
      const refused = [rev, alloc].find(
        (r): r is PromiseRejectedResult => r.status === 'rejected',
      );
      // The lock orders the two writers; the loser's refusal depends on which
      // one won. An allocation that commits first leaves 300.00 unallocated,
      // so the 700.00 reversal (no unwind plan) is refused as needing an
      // unwind; a reversal that commits first leaves no headroom to allocate.
      expect(refused?.reason).toMatchObject({
        code:
          alloc.status === 'fulfilled'
            ? 'FINANCE.REVERSAL.UNWIND_REQUIRED'
            : 'FINANCE.HEADROOM.EXCEEDED',
      });
      const used = await pool.query<{ allocated: string; reversed: string }>(
        `SELECT
         (SELECT COALESCE(SUM(amount), 0)::text FROM public.ledger_allocations
           WHERE settlement_id = $1 AND tenant_id = $2) AS allocated,
         (SELECT COALESCE(SUM(amount), 0)::text FROM public.ledger_adjustments
           WHERE settlement_id = $1 AND tenant_id = $2 AND kind = 'reversal') AS reversed`,
        [s.id, IDS.tenant],
      );
      const total = new Prisma.Decimal(used.rows[0].allocated).plus(
        used.rows[0].reversed,
      );
      expect(total.toFixed(2)).toBe('700.00');
    });

    it('B65-C3 racing provider reservations after 80.00 aid reserve at most the remaining 20.00', async () => {
      await insertObligation(obligation(1), '100.00');
      const parts = await seedAidAndIntents(obligation(1), 4);
      const reserver = new UnresolvedPayoutEntitlementReserver();
      // Four concurrent 15.00 prompts on 20.00 headroom: the tenant finance
      // lock inside reserveEntitlementBeforeDispatch must admit exactly one.
      const verdicts = await Promise.all(
        parts.map(({ intent: i, effect }) =>
          prisma.$transaction((tx) =>
            reserveEntitlementBeforeDispatch(tx, reserver, i, effect),
          ),
        ),
      );
      expect(verdicts.filter((v) => v.outcome === 'reserved')).toHaveLength(1);
      expect(
        verdicts.filter(
          (v) =>
            v.outcome === 'deny' &&
            v.reason === 'obligation_headroom_insufficient',
        ),
      ).toHaveLength(3);
      const held = await pool.query<{ held: string }>(
        `SELECT COALESCE(SUM(amount_minor), 0)::text AS held
           FROM public.provider_operation_reservations
          WHERE tenant_id = $1 AND obligation_ref = $2 AND state = 'HELD'`,
        [IDS.tenant, obligation(1)],
      );
      expect(held.rows[0].held).toBe('1500');
    });

    it('B65-C2 write-off headroom reads committed aid from the real tables', async () => {
      await insertObligation(obligation(1), '100.00');
      await seedAidAndIntents(obligation(1), 0);
      const headroom = await prisma.$transaction((tx) =>
        writeoffHeadroom(
          tx,
          IDS.tenant,
          {
            invoiceId: obligation(1),
            studentId: IDS.student,
            organizationId: IDS.school,
            currency: 'KES',
            totalAmount: new Prisma.Decimal('100.00'),
            amountPaid: new Prisma.Decimal('0.00'),
            status: 'pending',
          },
          null,
        ),
      );
      expect(headroom.toFixed(2)).toBe('20.00');
    });

    it('B65 sweep: racing provider charge initiations after 80.00 aid never reserve above the remaining 20.00', async () => {
      await insertObligation(obligation(1), '100.00');
      await seedAidAndIntents(obligation(1), 0);
      const attempt = (paymentMethod: string, amount: string) =>
        reserveInvoicePaymentAttempt(prisma, {
          tenantId: IDS.tenant,
          invoiceId: obligation(1),
          paymentMethod,
          amount,
          nowMs: Date.now(),
        });
      // Three 100.00 charges (each valid before aid) race under the tenant
      // finance lock: every one is refused and leaves no reservation behind.
      const refused = await Promise.all([
        attempt('stripe', '100.00'),
        attempt('mpesa', '100.00'),
        attempt('momo', '100.00'),
      ]);
      expect(refused).toEqual([null, null, null]);
      // The remaining 20.00 is still chargeable: a refusal never poisoned the key.
      await expect(attempt('mpesa', '20.00')).resolves.not.toBeNull();
    });
  },
);
