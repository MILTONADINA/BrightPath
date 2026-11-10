/**
 * BP-PAYMENT-REVERSAL-001 (owner decision LB-06-F04, Option A) behaviour proof.
 *
 * Criteria: BP-PAYMENT-REVERSAL-AC-001 (source settlement, authority, exact
 * amount/currency, concurrent adjustment and allocation effects conserve the
 * ledger and its history) and BP-BLUEPRINT-0269-R02-AC-001 (no transition
 * exceeds remaining headroom; original receipts stay attributable).
 *
 * The store is an in-memory fake with transactional commit and rollback. Scope
 * helpers are replaced by simple equivalents, so these tests prove the
 * reversal state machine, not the production SQL scope predicate.
 */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { invoiceStatusForPaid } from './invoice-status';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';
import { PaymentReversalService } from './payment-reversal.service';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertPaymentRelations: jest.fn(async () => undefined),
  lockAndAssertInvoiceRelations: jest.fn(async () => undefined),
  lockFinanceTenantWriter: jest.fn(async () => undefined),
}));

jest.mock('./finance-organization-scope.helper', () => {
  const { Prisma: P } = jest.requireActual('@prisma/client');
  const scoped = (scope?: { tenantWide: boolean; organizationIds: string[] }) =>
    scope && !scope.tenantWide;
  return {
    paymentOrganizationWhere: (
      scope?: { tenantWide: boolean; organizationIds: string[] },
      tenantId?: string,
    ) =>
      scoped(scope)
        ? { organization_id: { in: scope!.organizationIds } }
        : { tenant_id: tenantId },
    organizationScopeSql: (
      _column: unknown,
      scope?: { tenantWide: boolean; organizationIds: string[] },
    ) =>
      scoped(scope)
        ? P.sql`AND r.organization_id = ANY(${scope!.organizationIds}::uuid[])`
        : P.empty,
  };
});

type Row = Record<string, unknown>;
type Db = {
  payments: Row[];
  invoices: Row[];
  refunds: Row[];
  payment_allocations: Row[];
  payment_reversals: Row[];
  payment_reversal_allocations: Row[];
  audit_logs: Row[];
};

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ORG_A = '22222222-2222-4222-8222-222222222222';
const ORG_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const STUDENT = '33333333-3333-4333-8333-333333333333';
const PAYMENT = '44444444-4444-4444-8444-444444444444';
const INVOICE = '55555555-5555-4555-8555-555555555555';
const PREPARER = '66666666-6666-4666-8666-666666666666';
const APPROVER = '77777777-7777-4777-8777-777777777777';
const KEY = `reversal:${PAYMENT}:cheque-004512`;
const ROW_B = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const PAYMENT_B = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const INVOICE_B = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const STUDENT_B = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const ROW_SELF = '10101010-1010-4101-8101-101010101010';

const D = (value: string | number) => new Prisma.Decimal(value);

function freshDb(overrides: Partial<Db> = {}): Db {
  return {
    payments: [
      {
        id: PAYMENT,
        tenant_id: TENANT_A,
        organization_id: ORG_A,
        student_id: STUDENT,
        invoice_id: INVOICE,
        amount: D('1234.56'),
        payment_method: 'cheque',
        status: 'completed',
        currency: 'KES',
        deleted_at: null,
      },
    ],
    invoices: [
      {
        id: INVOICE,
        tenant_id: TENANT_A,
        total_amount: D('1234.56'),
        amount_paid: D('1234.56'),
        balance: D('0'),
        status: 'paid',
        currency: 'KES',
        deleted_at: null,
      },
    ],
    refunds: [],
    payment_allocations: [],
    payment_reversals: [],
    payment_reversal_allocations: [],
    audit_logs: [],
    ...overrides,
  };
}

const clone = (db: Db): Db => ({
  payments: db.payments.map((r) => ({ ...r })),
  invoices: db.invoices.map((r) => ({ ...r })),
  refunds: db.refunds.map((r) => ({ ...r })),
  payment_allocations: db.payment_allocations.map((r) => ({ ...r })),
  payment_reversals: db.payment_reversals.map((r) => ({ ...r })),
  payment_reversal_allocations: db.payment_reversal_allocations.map((r) => ({
    ...r,
  })),
  audit_logs: db.audit_logs.map((r) => ({ ...r })),
});

function matchValue(actual: unknown, expected: unknown): boolean {
  if (expected === null) return actual === null || actual === undefined;
  if (
    expected &&
    typeof expected === 'object' &&
    !(expected instanceof Prisma.Decimal)
  ) {
    const op = expected as Record<string, unknown>;
    if ('in' in op) return (op.in as unknown[]).includes(actual);
    if ('not' in op) return actual !== op.not;
    if ('gte' in op) return D(actual as string).gte(op.gte as string);
    return false;
  }
  if (actual instanceof Prisma.Decimal)
    return actual.equals(expected as string);
  // Postgres compares uuid columns case-insensitively; mirror that for ids.
  if (
    typeof actual === 'string' &&
    typeof expected === 'string' &&
    UUID_SHAPE.test(expected)
  ) {
    return actual.toLowerCase() === expected.toLowerCase();
  }
  return actual === expected;
}

const UUID_SHAPE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  if ('AND' in where) return true;
  return Object.entries(where).every(([key, expected]) =>
    expected === undefined ? true : matchValue(row[key], expected),
  );
}

function applyData(row: Row, data: Row): void {
  for (const [key, value] of Object.entries(data)) {
    const v = value as Record<string, unknown> | unknown;
    if (v && typeof v === 'object' && 'decrement' in (v as Row)) {
      row[key] = (row[key] as Prisma.Decimal).minus(
        (v as Row).decrement as string,
      );
    } else {
      row[key] = value;
    }
  }
}

function buildDb(state: Db) {
  const table = (name: keyof Db) => ({
    findFirst: async ({ where }: { where?: Row } = {}) => {
      const row = state[name].find((r) => matches(r, where));
      return row ? { ...row } : null;
    },
    findMany: async ({ where }: { where?: Row } = {}) =>
      state[name].filter((r) => matches(r, where)).map((r) => ({ ...r })),
    count: async ({ where }: { where?: Row } = {}) =>
      state[name].filter((r) => matches(r, where)).length,
    updateMany: async ({ where, data }: { where: Row; data: Row }) => {
      const hits = state[name].filter((r) => matches(r, where));
      hits.forEach((r) => applyData(r, data));
      return { count: hits.length };
    },
    create: async ({ data }: { data: Row }) => {
      const row: Row = {
        id: randomUUID(),
        status: 'requested',
        decided_by: null,
        decided_at: null,
        decision_note: null,
        created_at: new Date(),
        updated_at: new Date(),
        ...data,
      };
      if (typeof row.amount === 'string') row.amount = D(row.amount);
      state[name].push(row);
      return { ...row };
    },
  });

  const rawQuery = async (sql: { sql: string; values: unknown[] }) => {
    const values = sql.values;
    if (sql.sql.includes('FROM payment_allocations')) {
      const paymentId = values[0];
      return state.payment_allocations.some((r) => r.payment_id === paymentId)
        ? [{ found: 1 }]
        : [];
    }
    if (sql.sql.includes('FROM payment_reversals r')) {
      const orgIds = values.find((v): v is string[] => Array.isArray(v));
      const inScope = (r: Row) =>
        !orgIds || orgIds.includes(r.organization_id as string);
      if (sql.sql.includes('r.idempotency_key')) {
        const [tenant, key] = values;
        return state.payment_reversals
          .filter(
            (r) =>
              r.tenant_id === tenant && r.idempotency_key === key && inScope(r),
          )
          .slice(0, 1)
          .map((r) => ({ id: r.id }));
      }
      if (sql.sql.includes('r.payment_id')) {
        const [tenant, paymentId] = values;
        return state.payment_reversals
          .filter(
            (r) =>
              r.tenant_id === tenant &&
              r.payment_id === paymentId &&
              ['requested', 'applied'].includes(r.status as string) &&
              inScope(r),
          )
          .slice(0, 1)
          .map((r) => ({ id: r.id }));
      }
      if (sql.sql.includes('r.requested_by <>')) {
        const [tenant, actor] = values;
        const pending = state.payment_reversals
          .filter(
            (r) =>
              r.tenant_id === tenant &&
              r.status === 'requested' &&
              r.requested_by !== actor &&
              inScope(r),
          )
          .sort(
            (a, b) =>
              new Date(a.created_at as Date).getTime() -
                new Date(b.created_at as Date).getTime() ||
              String(a.id).localeCompare(String(b.id)),
          );
        if (sql.sql.includes('count(*)')) return [{ total: pending.length }];
        const [limit, offset] = values.filter(
          (v): v is number => typeof v === 'number',
        );
        return pending.slice(offset, offset + limit).map((r) => ({ id: r.id }));
      }
      const id = values[0];
      const tenant = values[1];
      return state.payment_reversals
        .filter((r) => r.id === id && r.tenant_id === tenant && inScope(r))
        .map((r) => ({ id: r.id }));
    }
    throw new Error(`unexpected raw query: ${sql.sql}`);
  };

  return {
    payments: table('payments'),
    invoices: table('invoices'),
    refunds: table('refunds'),
    payment_reversals: table('payment_reversals'),
    payment_reversal_allocations: table('payment_reversal_allocations'),
    audit_logs: table('audit_logs'),
    $queryRaw: rawQuery,
  };
}

async function makeHarness(initial?: Partial<Db>) {
  let db = freshDb(initial);
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const prisma = {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const work = clone(db);
      const result = await fn(buildDb(work));
      db = work;
      return result;
    },
  };
  // Nest's own DI supplies the fakes as typed tokens, so no cast is needed.
  const moduleRef = await Test.createTestingModule({
    providers: [
      PaymentReversalService,
      { provide: PrismaService, useValue: prisma },
      { provide: AuditService, useValue: audit },
    ],
  }).compile();
  const service = moduleRef.get(PaymentReversalService);
  return {
    service,
    audit,
    snapshot: () => clone(db),
    state: () => db,
    seed: (patch: Partial<Db>) => {
      db = { ...db, ...patch };
    },
  };
}

const money = (value: unknown) =>
  new Prisma.Decimal(value as string).toFixed(2);

describe('PaymentReversalService (BP-PAYMENT-REVERSAL-001)', () => {
  const schoolScope = { tenantWide: false, organizationIds: [ORG_A] };

  it('positive: request, then a different approver applies an exact reversal', async () => {
    const h = await makeHarness();
    const before = h.snapshot();
    const paymentBefore = JSON.stringify(before.payments);
    console.log(
      `before: invoice amount_paid=${money(before.invoices[0].amount_paid)} balance=${money(before.invoices[0].balance)} status=${before.invoices[0].status}`,
    );

    const requested = await h.service.request(
      TENANT_A,
      PAYMENT,
      PREPARER,
      KEY,
      'Cheque 004512 returned unpaid',
    );
    expect(requested.status).toBe('requested');
    expect(money(h.state().invoices[0].amount_paid)).toBe('1234.56');

    const applied = await h.service.approve(
      TENANT_A,
      requested.id,
      APPROVER,
      'Bank return advice checked',
    );
    const after = h.state();
    console.log(
      `after: invoice amount_paid=${money(after.invoices[0].amount_paid)} balance=${money(after.invoices[0].balance)} status=${after.invoices[0].status}`,
    );

    expect(applied.status).toBe('applied');
    expect(applied.decided_by).toBe(APPROVER);
    expect(money(after.invoices[0].amount_paid)).toBe('0.00');
    expect(money(after.invoices[0].balance)).toBe('1234.56');
    expect(after.invoices[0].status).toBe(
      invoiceStatusForPaid(D('0'), D('1234.56')),
    );
    expect(after.payment_reversal_allocations).toHaveLength(1);
    expect(after.payment_reversal_allocations[0]).toMatchObject({
      reversal_id: requested.id,
      invoice_id: INVOICE,
    });
    expect(money(after.payment_reversal_allocations[0].amount)).toBe('1234.56');
    // The original payment row is retained untouched.
    expect(JSON.stringify(after.payments)).toBe(paymentBefore);
    // The decision audit is committed in the same transaction as the reversal.
    expect(after.audit_logs).toEqual([
      expect.objectContaining({
        action: 'CREATE',
        resource_type: 'PaymentReversal',
        resource_id: requested.id,
        user_id: PREPARER,
        status: 'success',
      }),
      expect.objectContaining({
        action: 'UPDATE',
        resource_type: 'PaymentReversal',
        resource_id: requested.id,
        user_id: APPROVER,
        status: 'success',
      }),
    ]);
  });

  it('positive: approving the same decision twice is a replay and reverses once', async () => {
    const h = await makeHarness();
    const requested = await h.service.request(
      TENANT_A,
      PAYMENT,
      PREPARER,
      KEY,
      'Keyed twice',
    );
    await h.service.approve(TENANT_A, requested.id, APPROVER, null);
    await h.service.approve(TENANT_A, requested.id, APPROVER, null);
    expect(money(h.state().invoices[0].amount_paid)).toBe('0.00');
    expect(h.state().payment_reversal_allocations).toHaveLength(1);
  });

  it('positive: a rejected request does not block a later correct request', async () => {
    const h = await makeHarness();
    const first = await h.service.request(
      TENANT_A,
      PAYMENT,
      PREPARER,
      KEY,
      'Wrong learner',
    );
    const rejected = await h.service.reject(
      TENANT_A,
      first.id,
      APPROVER,
      'Recorded correctly',
    );
    expect(rejected.status).toBe('rejected');
    expect(money(h.state().invoices[0].amount_paid)).toBe('1234.56');

    const secondKey = `reversal:${PAYMENT}:cheque-004512-b`;
    const second = await h.service.request(
      TENANT_A,
      PAYMENT,
      PREPARER,
      secondKey,
      'Bank return',
    );
    expect(second.status).toBe('requested');
  });

  it('negative: a payment of another tenant is not found (cross-tenant denied)', async () => {
    const h = await makeHarness();
    await expect(
      h.service.request(TENANT_B, PAYMENT, PREPARER, KEY, 'Cross tenant'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(h.state().payment_reversals).toHaveLength(0);
  });

  it('negative: a payment of another school is not found (cross-school denied)', async () => {
    const h = await makeHarness();
    await expect(
      h.service.request(TENANT_A, PAYMENT, PREPARER, KEY, 'Cross school', {
        tenantWide: false,
        organizationIds: [ORG_B],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(h.state().payment_reversals).toHaveLength(0);
  });

  it('negative: an approver outside the reversal school cannot decide it', async () => {
    const h = await makeHarness();
    const requested = await h.service.request(
      TENANT_A,
      PAYMENT,
      PREPARER,
      KEY,
      'Scoped decision',
      schoolScope,
    );
    await expect(
      h.service.approve(TENANT_A, requested.id, APPROVER, null, {
        tenantWide: false,
        organizationIds: [ORG_B],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(h.state().payment_reversals[0].status).toBe('requested');
    expect(money(h.state().invoices[0].amount_paid)).toBe('1234.56');
  });

  it('negative: approval locks the invoice under the approver school scope (cross-school invoice denied)', async () => {
    const h = await makeHarness();
    const requested = await h.service.request(
      TENANT_A,
      PAYMENT,
      PREPARER,
      KEY,
      'Invoice scope',
      schoolScope,
    );
    const lockInvoice = jest.mocked(lockAndAssertInvoiceRelations);
    lockInvoice.mockClear();
    await h.service.approve(
      TENANT_A,
      requested.id,
      APPROVER,
      null,
      schoolScope,
    );
    expect(lockInvoice).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        tenantId: TENANT_A,
        invoiceId: INVOICE,
        actorScope: schoolScope,
      }),
    );
  });

  it('negative: the preparer cannot approve their own reversal (self-approval denied)', async () => {
    const h = await makeHarness();
    const before = h.snapshot();
    const requested = await h.service.request(
      TENANT_A,
      PAYMENT,
      PREPARER,
      KEY,
      'Self approval',
    );
    await expect(
      h.service.approve(TENANT_A, requested.id, PREPARER, null),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(h.state().payment_reversals[0].status).toBe('requested');
    expect(h.state().invoices).toEqual(before.invoices);
  });

  it('negative: a provider capture cannot be reversed here', async () => {
    const h = await makeHarness();
    h.seed({
      payments: [{ ...freshDb().payments[0], payment_method: 'mpesa' }],
    });
    await expect(
      h.service.request(TENANT_A, PAYMENT, PREPARER, KEY, 'Provider capture'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(h.state().payment_reversals).toHaveLength(0);
  });

  it('negative: a live refund blocks the reversal', async () => {
    const h = await makeHarness({
      refunds: [
        {
          id: randomUUID(),
          tenant_id: TENANT_A,
          payment_id: PAYMENT,
          status: 'approved',
          deleted_at: null,
        },
      ],
    });
    await expect(
      h.service.request(TENANT_A, PAYMENT, PREPARER, KEY, 'Refund on record'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.state().payment_reversals).toHaveLength(0);
  });

  it('negative: an allocation ledger on the payment blocks the reversal', async () => {
    const h = await makeHarness({
      payment_allocations: [{ payment_id: PAYMENT, invoice_id: INVOICE }],
    });
    await expect(
      h.service.request(TENANT_A, PAYMENT, PREPARER, KEY, 'Allocated'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('negative: a replayed key with different terms is refused, the same terms replay', async () => {
    const h = await makeHarness();
    const first = await h.service.request(
      TENANT_A,
      PAYMENT,
      PREPARER,
      KEY,
      'Same terms',
    );
    const replay = await h.service.request(
      TENANT_A,
      PAYMENT,
      PREPARER,
      KEY,
      'Same terms',
    );
    expect(replay.id).toBe(first.id);
    expect(h.state().payment_reversals).toHaveLength(1);
    await expect(
      h.service.request(TENANT_A, PAYMENT, PREPARER, KEY, 'Different terms'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('positive: a same-key replay with an uppercase payment id replays (SCOPE-1)', async () => {
    // Postgres returns uuids in lowercase; the path id may arrive in any case.
    const MIXED = '4444aaaa-4444-4444-8444-44444444444a';
    const MIXED_KEY = `reversal:${MIXED}:cheque-004512`;
    const h = await makeHarness({
      payments: [{ ...freshDb().payments[0], id: MIXED }],
    });
    const first = await h.service.request(
      TENANT_A,
      MIXED,
      PREPARER,
      MIXED_KEY,
      'Same terms',
    );
    const replay = await h.service.request(
      TENANT_A,
      MIXED.toUpperCase(),
      PREPARER,
      MIXED_KEY,
      'Same terms',
    );
    expect(replay.id).toBe(first.id);
    expect(h.state().payment_reversals).toHaveLength(1);
  });

  it('negative: a second live reversal for the same payment is refused', async () => {
    const h = await makeHarness();
    await h.service.request(TENANT_A, PAYMENT, PREPARER, KEY, 'First request');
    await expect(
      h.service.request(
        TENANT_A,
        PAYMENT,
        PREPARER,
        `reversal:${PAYMENT}:second-token`,
        'Second request',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.state().payment_reversals).toHaveLength(1);
  });

  it('negative: a refund approved after the request blocks the decision and leaves the invoice intact', async () => {
    const h = await makeHarness();
    const requested = await h.service.request(
      TENANT_A,
      PAYMENT,
      PREPARER,
      KEY,
      'Race',
    );
    h.seed({
      refunds: [
        {
          id: randomUUID(),
          tenant_id: TENANT_A,
          payment_id: PAYMENT,
          status: 'approved',
          deleted_at: null,
        },
      ],
    });
    await expect(
      h.service.approve(TENANT_A, requested.id, APPROVER, null),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.state().payment_reversals[0].status).toBe('requested');
    expect(money(h.state().invoices[0].amount_paid)).toBe('1234.56');
    expect(h.state().payment_reversal_allocations).toHaveLength(0);
  });

  it('negative: an invoice paid total below the amount rolls back the whole decision', async () => {
    const h = await makeHarness();
    const requested = await h.service.request(
      TENANT_A,
      PAYMENT,
      PREPARER,
      KEY,
      'Underflow',
    );
    h.seed({
      invoices: [{ ...freshDb().invoices[0], amount_paid: D('1000.00') }],
    });
    await expect(
      h.service.approve(TENANT_A, requested.id, APPROVER, null),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.state().payment_reversals[0].status).toBe('requested');
    expect(money(h.state().invoices[0].amount_paid)).toBe('1000.00');
    expect(h.state().payment_reversal_allocations).toHaveLength(0);
  });

  it('negative: an invoice in another currency refuses the decision with no balance write (per-currency)', async () => {
    const h = await makeHarness();
    const requested = await h.service.request(
      TENANT_A,
      PAYMENT,
      PREPARER,
      KEY,
      'Currency',
    );
    h.seed({
      invoices: [{ ...freshDb().invoices[0], currency: 'USD' }],
    });
    await expect(
      h.service.approve(TENANT_A, requested.id, APPROVER, null),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.state().payment_reversals[0].status).toBe('requested');
    expect(money(h.state().invoices[0].amount_paid)).toBe('1234.56');
    expect(h.state().payment_reversal_allocations).toHaveLength(0);
  });

  describe('school scope of request lookups and the approver queue', () => {
    /** A school-B reversal row; overrides pick the scenario. */
    const schoolBRow = (overrides: Row = {}): Row => ({
      id: ROW_B,
      tenant_id: TENANT_A,
      organization_id: ORG_B,
      payment_id: PAYMENT_B,
      student_id: STUDENT_B,
      amount: D('75.00'),
      currency: 'USD',
      payment_method: 'cheque',
      reason: 'School B cheque',
      status: 'requested',
      idempotency_key: KEY,
      request_digest: 'b'.repeat(64),
      requested_by: PREPARER,
      decided_by: null,
      decided_at: null,
      decision_note: null,
      created_at: new Date('2026-11-01T00:00:00Z'),
      updated_at: new Date('2026-11-01T00:00:00Z'),
      ...overrides,
    });
    const paymentB: Row = {
      id: PAYMENT_B,
      tenant_id: TENANT_A,
      organization_id: ORG_B,
      student_id: STUDENT_B,
      invoice_id: INVOICE_B,
      amount: D('75.00'),
      payment_method: 'cheque',
      status: 'completed',
      currency: 'USD',
      deleted_at: null,
    };
    const invoiceB: Row = {
      id: INVOICE_B,
      tenant_id: TENANT_A,
      total_amount: D('75.00'),
      amount_paid: D('75.00'),
      balance: D('0'),
      status: 'paid',
      currency: 'USD',
      deleted_at: null,
    };

    it('negative: a school B reversal with the same key is invisible to a school A request', async () => {
      const h = await makeHarness();
      h.seed({ payment_reversals: [schoolBRow()] });
      const row = await h.service.request(
        TENANT_A,
        PAYMENT,
        PREPARER,
        KEY,
        'School A request',
        schoolScope,
      );
      expect(row.payment_id).toBe(PAYMENT);
      const schoolB = h.state().payment_reversals.find((r) => r.id === ROW_B);
      expect(schoolB?.status).toBe('requested');
    });

    it('control: a tenant-wide caller sees the school B row, so the same key conflicts', async () => {
      const h = await makeHarness();
      h.seed({ payment_reversals: [schoolBRow()] });
      await expect(
        h.service.request(TENANT_A, PAYMENT, PREPARER, KEY, 'Tenant request'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('negative: a school B live reversal is invisible to a school A live-reversal check', async () => {
      // The row sits on the school-A payment on purpose: only the school
      // predicate can hide it from the live-reversal lookup.
      const h = await makeHarness();
      h.seed({
        payment_reversals: [
          schoolBRow({
            payment_id: PAYMENT,
            idempotency_key: `reversal:${PAYMENT}:other-token`,
            status: 'applied',
          }),
        ],
      });
      const row = await h.service.request(
        TENANT_A,
        PAYMENT,
        PREPARER,
        KEY,
        'School A live check',
        schoolScope,
      );
      expect(row.status).toBe('requested');
    });

    it('control: a tenant-wide caller sees the school B live reversal and is refused', async () => {
      const h = await makeHarness();
      h.seed({
        payment_reversals: [
          schoolBRow({
            payment_id: PAYMENT,
            idempotency_key: `reversal:${PAYMENT}:other-token`,
            status: 'applied',
          }),
        ],
      });
      await expect(
        h.service.request(TENANT_A, PAYMENT, PREPARER, KEY, 'Tenant live'),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('positive: the approver queue is school-scoped, excludes own requests, pages, and shows invoice currency', async () => {
      const h = await makeHarness();
      const schoolARequest = await h.service.request(
        TENANT_A,
        PAYMENT,
        PREPARER,
        KEY,
        'School A request',
        schoolScope,
      );
      h.seed({
        payments: [...h.state().payments, paymentB],
        invoices: [...h.state().invoices, invoiceB],
        payment_reversals: [
          ...h.state().payment_reversals,
          schoolBRow(),
          schoolBRow({
            id: ROW_SELF,
            organization_id: ORG_A,
            student_id: STUDENT,
            payment_id: PAYMENT,
            requested_by: APPROVER,
            amount: D('1234.56'),
            currency: 'KES',
            idempotency_key: `reversal:${PAYMENT}:self-token`,
            created_at: new Date('2026-11-02T00:00:00Z'),
          }),
        ],
      });

      const schoolA = await h.service.listPending(
        TENANT_A,
        APPROVER,
        { limit: 25, offset: 0 },
        schoolScope,
      );
      expect(schoolA.items.map((item) => item.id)).toEqual([schoolARequest.id]);
      expect(schoolA.items[0].invoice_currency).toBe('KES');
      expect(schoolA.total).toBe(1);

      const schoolB = await h.service.listPending(
        TENANT_A,
        APPROVER,
        { limit: 25, offset: 0 },
        { tenantWide: false, organizationIds: [ORG_B] },
      );
      expect(schoolB.items.map((item) => item.id)).toEqual([ROW_B]);
      expect(schoolB.items[0].invoice_currency).toBe('USD');

      const tenant = await h.service.listPending(TENANT_A, APPROVER, {
        limit: 25,
        offset: 0,
      });
      expect(tenant.items.map((item) => item.id)).toEqual([
        ROW_B,
        schoolARequest.id,
      ]);
      expect(tenant.items.map((item) => item.invoice_currency)).toEqual([
        'USD',
        'KES',
      ]);
      // Per-row currencies only: the page never carries a money total.
      expect(Object.keys(tenant).sort()).toEqual([
        'items',
        'limit',
        'offset',
        'total',
      ]);

      const second = await h.service.listPending(TENANT_A, APPROVER, {
        limit: 1,
        offset: 1,
      });
      expect(second.items.map((item) => item.id)).toEqual([schoolARequest.id]);
      expect(second.total).toBe(2);
    });
  });
});
