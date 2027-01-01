import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';

/**
 * In-memory ledger store for the row-named behaviour specs. It implements only
 * the Prisma calls the ledger makes, filters on the same tenant/school
 * predicates, and serialises transactions the way the tenant finance writer
 * advisory lock does, so concurrent calls interleave exactly as in Postgres
 * under that lock. Excluded from the build (`*.spec-helper.ts`).
 */
export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const OTHER_SCHOOL = '29999999-2222-4222-8222-222222222222';
export const STUDENT = '33333333-3333-4333-8333-333333333333';
export const OTHER_STUDENT = '39999999-3333-4333-8333-333333333333';
export const PAYER = '44444444-4444-4444-8444-444444444444';
export const PREPARER = '55555555-5555-4555-8555-555555555555';
export const APPROVER = '66666666-6666-4666-8666-666666666666';
export const SETTLEMENT = '77777777-7777-4777-8777-777777777777';
export const INVOICE_A = '88888888-8888-4888-8888-888888888881';
export const INVOICE_B = '88888888-8888-4888-8888-888888888882';
export const scope = { tenantWide: false, organizationIds: [SCHOOL] };

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

let seq = 0;
export function uuid(): string {
  seq += 1;
  const n = String(seq).padStart(12, '0');
  return `aaaaaaaa-aaaa-4aaa-8aaa-${n}`;
}

function cmp(a: unknown, b: unknown): number {
  return String(a).localeCompare(String(b));
}

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    const value = row[key];
    if (
      cond !== null &&
      typeof cond === 'object' &&
      !(cond instanceof Prisma.Decimal)
    ) {
      const c = cond as { in?: unknown[]; not?: unknown; gt?: unknown };
      if (c.in && !c.in.includes(value)) return false;
      if ('notIn' in c && Array.isArray(c.notIn) && c.notIn.includes(value))
        return false;
      if ('not' in c && value === c.not) return false;
      if ('gt' in c && !(cmp(value, c.gt) > 0)) return false;
      return true;
    }
    return value === cond;
  });
}

function table(rows: Row[]) {
  const sum = (where: Where) =>
    rows
      .filter((r) => matches(r, where))
      .reduce<Prisma.Decimal | null>(
        (acc, r) =>
          (acc ?? new Prisma.Decimal(0)).plus(r.amount as Prisma.Decimal),
        null,
      );
  return {
    rows,
    findFirst: jest.fn(({ where }: { where: Where }) =>
      Promise.resolve(rows.find((r) => matches(r, where)) ?? null),
    ),
    findMany: jest.fn(({ where, take }: { where: Where; take?: number }) =>
      Promise.resolve(
        rows
          .filter((r) => matches(r, where))
          .sort((a, b) => cmp(a.id, b.id))
          .slice(0, take ?? rows.length),
      ),
    ),
    aggregate: jest.fn(({ where }: { where: Where }) =>
      Promise.resolve({
        _sum: { amount: sum(where) },
      }),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const row: Row = {
        id: uuid(),
        version: 1,
        created_at: new Date(),
        updated_at: new Date(),
        cause_adjustment_id: null,
        correction_of: null,
        decision_intent_id: null,
        decision_digest: null,
        ...data,
        // Money tables carry an exact amount; an amount-less fact table
        // (e.g. finance_payment_dispute_events) stores none.
        ...(data.amount === undefined
          ? {}
          : {
              amount: new Prisma.Decimal(data.amount as Prisma.Decimal.Value),
            }),
      };
      const dup = rows.find(
        (r) =>
          r.tenant_id === row.tenant_id &&
          r.intent_id === row.intent_id &&
          r.obligation_id === row.obligation_id &&
          r.kind === row.kind,
      );
      if (dup)
        return Promise.reject(
          Object.assign(new Error('unique'), { code: 'P2002' }),
        );
      rows.push(row);
      return Promise.resolve(row);
    }),
    updateMany: jest.fn(({ where, data }: { where: Where; data: Row }) => {
      const hit = rows.filter((r) => matches(r, where));
      for (const r of hit) {
        for (const [k, v] of Object.entries(data)) {
          if (v && typeof v === 'object' && 'increment' in (v as Row)) {
            r[k] = (r[k] as number) + (v as { increment: number }).increment;
          } else {
            r[k] = v;
          }
        }
      }
      return Promise.resolve({ count: hit.length });
    }),
    groupBy: jest.fn(({ by, where }: { by: string[]; where: Where }) => {
      const groups = new Map<string, Row>();
      for (const r of rows.filter((x) => matches(x, where))) {
        const key = by.map((k) => String(r[k])).join('|');
        const g = groups.get(key) ?? {
          ...Object.fromEntries(by.map((k) => [k, r[k]])),
          _sum: { amount: new Prisma.Decimal(0) },
        };
        (g._sum as { amount: Prisma.Decimal }).amount = (
          g._sum as { amount: Prisma.Decimal }
        ).amount.plus(r.amount as Prisma.Decimal);
        groups.set(key, g);
      }
      return Promise.resolve([...groups.values()]);
    }),
  };
}

/** Same in-memory table, for row-named specs that need another table. */
export const ledgerTable = (rows: Row[] = []) => table(rows);

/**
 * Feature 18 corrections (minor units) on one settlement id. Only an APPROVED
 * decision draws on the settlement headroom, as in `loadLedgerSettlement`.
 */
export function correctionsTable(rows: Row[] = []) {
  const approved = (where: Where) =>
    rows.filter(
      (r) =>
        r.tenant_id === where.tenant_id &&
        r.organization_id === where.organization_id &&
        r.source_id === where.source_id &&
        (r.decision as Row | null)?.decision === 'approved',
    );
  return {
    rows,
    aggregate: jest.fn(({ where }: { where: Where }) =>
      Promise.resolve({
        _sum: {
          amount_minor: approved(where).reduce<bigint | null>(
            (acc, r) => (acc ?? 0n) + (r.amount_minor as bigint),
            null,
          ),
        },
      }),
    ),
  };
}

export interface InvoiceSeed {
  id: string;
  total: string;
  paid?: string;
  currency?: string | null;
  status?: string;
  studentId?: string;
  organizationId?: string;
}

export function ledgerStore() {
  const invoices: Row[] = [];
  const settlements = table([]);
  const allocations = table([]);
  const adjustments = table([]);
  const waivers = table([]);
  const audit = { create: jest.fn(() => Promise.resolve({})) };
  const invoicesApi = {
    findFirst: jest.fn(({ where }: { where: Where }) => {
      const inv = invoices.find(
        (i) => i.id === where.id && i.tenant_id === where.tenant_id,
      );
      return Promise.resolve(inv ?? null);
    }),
    update: jest.fn(),
    updateMany: jest.fn(),
  };
  const paymentRows: Row[] = [];
  const refunds = table([]);
  const disputes = table([]);
  const disputeEvents = table([]);
  const paymentReversals = table([]);
  const tx = {
    $queryRaw: jest.fn(() => Promise.resolve([{ locked: true }])),
    invoices: invoicesApi,
    payments: {
      findFirst: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          paymentRows.find(
            (p) => p.id === where.id && p.tenant_id === where.tenant_id,
          ) ?? null,
        ),
      ),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    refunds,
    payment_reversals: paymentReversals,
    alumni_fund_allocations: {
      aggregate: jest.fn(() =>
        Promise.resolve({ _sum: { amount_minor: null } }),
      ),
    },
    finance_payment_disputes: disputes,
    finance_payment_dispute_events: disputeEvents,
    collection_settlements: settlements,
    ledger_allocations: allocations,
    ledger_adjustments: adjustments,
    ledger_corrections: correctionsTable(),
    aid_credits: { groupBy: jest.fn().mockResolvedValue([]) },
    finance_waivers: waivers,
    students: {
      findFirst: jest.fn(() =>
        Promise.resolve({
          id: STUDENT,
          organization_id: SCHOOL,
        }),
      ),
    },
    audit_logs: audit,
    ...auditFactsFake(),
  };
  let chain: Promise<unknown> = Promise.resolve();
  const prisma = {
    ...tx,
    // Serialised like the tenant finance writer advisory lock.
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => {
      const run = chain.then(() => fn(tx));
      chain = run.catch(() => undefined);
      return run;
    }),
  };
  return {
    tx,
    prisma,
    audit,
    seedInvoice(seed: InvoiceSeed) {
      invoices.push({
        id: seed.id,
        tenant_id: TENANT,
        student_id: seed.studentId ?? STUDENT,
        total_amount: new Prisma.Decimal(seed.total),
        amount_paid: new Prisma.Decimal(seed.paid ?? '0.00'),
        currency: seed.currency === undefined ? 'KES' : seed.currency,
        status: seed.status ?? 'sent',
        students: { organization_id: seed.organizationId ?? SCHOOL },
      });
    },
    payments: paymentRows,
    /** A settled legacy payment row (read only by the ledger). */
    seedPayment(seed: Partial<Row> & { id: string; amount: string }) {
      paymentRows.push({
        tenant_id: TENANT,
        student_id: STUDENT,
        currency: 'KES',
        status: 'completed',
        payment_method: 'cash',
        metadata: null,
        students: { organization_id: SCHOOL },
        ...seed,
        amount: new Prisma.Decimal(seed.amount),
      });
    },
    seedSettlement(seed: Partial<Row> & { amount: string }) {
      settlements.rows.push({
        id: SETTLEMENT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: STUDENT,
        payer_ref: null,
        currency: 'KES',
        state: 'manual',
        origin: 'manual',
        provider_account_ref: null,
        version: 1,
        ...seed,
        amount: new Prisma.Decimal(seed.amount),
      });
    },
  };
}

/** Exact total of allocated − unwound value for one settlement. */
export function netAllocated(rows: Row[], settlementId = SETTLEMENT) {
  return rows
    .filter((r) => r.settlement_id === settlementId)
    .reduce(
      (acc, r) =>
        r.kind === 'allocate'
          ? acc.plus(r.amount as Prisma.Decimal)
          : acc.minus(r.amount as Prisma.Decimal),
      new Prisma.Decimal(0),
    );
}
