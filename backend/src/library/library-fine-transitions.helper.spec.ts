import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  UnavailableLibraryFineLedger,
  assessLibraryFine,
  decideLibraryFineAppeal,
  fileLibraryFineAppeal,
} from './library-fine-transitions.helper';
import { recordLibraryLoss, reviewLibraryLoss } from './library.helper';
import { recordLibraryReturn } from './library-return.helper';

// PENDING-MIGRATION-COVERAGE: library_titles @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_copies @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_licences @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_custody_transitions @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_loans @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_losses @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_loss_versions @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_policy_versions @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_obligations @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_appeals @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_intents @ 20261009002300_bpa_library.sql

// ---------------------------------------------------------------------------
// In-memory stand-in for the BPA-LIBRARY tables. It models what the database
// guarantees and the services rely on: atomic single-statement updateMany
// (compare-and-set), the unique and partial-unique indexes of the migration,
// and all-or-nothing transactions (an undo log per transaction, so concurrent
// transactions that interleave at an await never undo each other's writes).
// ---------------------------------------------------------------------------
type FakeRow = Record<string, any>;

function fakeMatch(row: FakeRow, where: FakeRow | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') return [].concat(cond).every((c) => fakeMatch(row, c));
    if (key === 'OR') return (cond as FakeRow[]).some((c) => fakeMatch(row, c));
    if (key === 'NOT') return ![].concat(cond).some((c) => fakeMatch(row, c));
    return fakeField(row[key], cond);
  });
}

function fakeField(value: any, cond: any): boolean {
  if (cond === null) return value === null || value === undefined;
  if (cond instanceof Date) return value instanceof Date && +value === +cond;
  if (typeof cond !== 'object') return value === cond;
  return Object.entries(cond).every(([op, arg]: [string, any]) => {
    if (op === 'in') return arg.includes(value);
    if (op === 'not')
      return arg === null ? value != null : !fakeField(value, arg);
    if (op === 'gt') return value > arg;
    if (op === 'gte') return value >= arg;
    if (op === 'lt') return value < arg;
    if (op === 'lte') return value <= arg;
    if (op === 'equals') return value === arg;
    if (op === 'mode') return true;
    if (op === 'contains')
      return String(value ?? '')
        .toLowerCase()
        .includes(String(arg).toLowerCase());
    throw new Error(`fake db: unsupported operator ${op}`);
  });
}

function fakeUniqueViolation(index: string) {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { target: index },
  });
}

// Tests may force a macrotask yield before every operation so that concurrent
// requests genuinely interleave between their read and their compare-and-set.
const FAKE_HOOKS = { yieldOps: false, seed: 1 };
function fakeJitter(): boolean {
  FAKE_HOOKS.seed = (FAKE_HOOKS.seed * 1103515245 + 12345) % 2147483648;
  return FAKE_HOOKS.seed % 3 !== 0;
}

class FakeTable {
  rows: FakeRow[] = [];
  calls: string[] = [];
  constructor(
    private readonly defaults: () => FakeRow,
    private readonly uniques: Array<
      [string, string[], ((r: FakeRow) => boolean)?]
    > = [],
  ) {}

  private checkUnique(row: FakeRow, ignore?: FakeRow) {
    for (const [name, cols, partial] of this.uniques) {
      if (partial && !partial(row)) continue;
      if (cols.some((c) => row[c] === null || row[c] === undefined)) continue;
      const clash = this.rows.some(
        (r) =>
          r !== ignore &&
          (!partial || partial(r)) &&
          cols.every((c) => r[c] === row[c]),
      );
      if (clash) throw fakeUniqueViolation(name);
    }
  }

  api = (undo: Array<() => void>) => {
    const pick = (row: FakeRow, select?: FakeRow) =>
      select
        ? Object.fromEntries(
            Object.keys(select)
              .filter((k) => select[k])
              .map((k) => [k, row[k]]),
          )
        : { ...row };
    const order = (rows: FakeRow[], orderBy: any) => {
      const specs = ([] as FakeRow[]).concat(orderBy ?? []);
      return [...rows].sort((a, b) => {
        for (const spec of specs) {
          const [[k, dir]] = Object.entries(spec) as [[string, string]];
          if (a[k] < b[k]) return dir === 'desc' ? 1 : -1;
          if (a[k] > b[k]) return dir === 'desc' ? -1 : 1;
        }
        return 0;
      });
    };
    const apply = (row: FakeRow, data: FakeRow) => {
      // Compute the next row first so a violated unique index leaves the row untouched.
      const next = { ...row };
      for (const [k, v] of Object.entries(data)) {
        if (v === undefined) continue;
        next[k] =
          v && typeof v === 'object' && 'increment' in (v as FakeRow)
            ? row[k] + (v as FakeRow).increment
            : v;
      }
      this.checkUnique(next, row);
      const before = { ...row };
      Object.assign(row, next);
      undo.push(() => Object.assign(row, before));
    };
    const api = {
      create: async ({ data }: FakeRow) => {
        const row = {
          ...this.defaults(),
          ...Object.fromEntries(
            Object.entries(data).filter(([, v]) => v !== undefined),
          ),
        };
        if (row.id === undefined && 'id' in this.defaults())
          row.id = randomUUID();
        this.checkUnique(row);
        this.rows.push(row);
        undo.push(() => this.rows.splice(this.rows.indexOf(row), 1));
        return { ...row };
      },
      findFirst: async ({ where, select, orderBy }: FakeRow = {}) => {
        const hit = order(
          this.rows.filter((r) => fakeMatch(r, where)),
          orderBy,
        )[0];
        return hit ? pick(hit, select) : null;
      },
      findUnique: async ({ where, select }: FakeRow) => {
        const hit = this.rows.find((r) => fakeMatch(r, where));
        return hit ? pick(hit, select) : null;
      },
      findMany: async ({
        where,
        select,
        orderBy,
        take,
        cursor,
        skip,
      }: FakeRow = {}) => {
        let rows = order(
          this.rows.filter((r) => fakeMatch(r, where)),
          orderBy,
        );
        if (cursor)
          rows = rows.slice(
            rows.findIndex((r) => r.id === cursor.id) + (skip ?? 0),
          );
        return rows.slice(0, take ?? rows.length).map((r) => pick(r, select));
      },
      updateMany: async ({ where, data }: FakeRow) => {
        const hits = this.rows.filter((r) => fakeMatch(r, where));
        hits.forEach((r) => apply(r, data));
        return { count: hits.length };
      },
      count: async ({ where }: FakeRow = {}) =>
        this.rows.filter((r) => fakeMatch(r, where)).length,
      aggregate: async ({ where, _sum }: FakeRow) => {
        const hits = this.rows.filter((r) => fakeMatch(r, where));
        return {
          _sum: Object.fromEntries(
            Object.keys(_sum).map((k) => [
              k,
              hits.length ? hits.reduce((s, r) => s + r[k], 0) : null,
            ]),
          ),
        };
      },
      groupBy: async ({ by, where }: FakeRow) => {
        const groups = new Map<string, FakeRow>();
        for (const r of this.rows.filter((x) => fakeMatch(x, where))) {
          const key = by.map((k: string) => r[k]).join('|');
          const g = groups.get(key) ?? {
            ...Object.fromEntries(by.map((k: string) => [k, r[k]])),
            _count: { _all: 0 },
          };
          g._count._all += 1;
          groups.set(key, g);
        }
        return [...groups.values()];
      },
    };
    return Object.fromEntries(
      Object.entries(api).map(([name, fn]) => [
        name,
        async (...args: any[]) => {
          if (FAKE_HOOKS.yieldOps && fakeJitter())
            await new Promise((resolve) => setImmediate(resolve));
          this.calls.push(name);
          return (fn as any)(...args);
        },
      ]),
    ) as typeof api;
  };
}

const NOW = () => new Date();
function createFakeLibraryDb(
  seed: {
    tenants?: FakeRow[];
    organizations?: FakeRow[];
    students?: FakeRow[];
    staff?: FakeRow[];
    user_roles?: FakeRow[];
    library_fine_policy_versions?: FakeRow[];
  } = {},
) {
  const stamp = () => ({ created_at: NOW(), updated_at: NOW() });
  const T = {
    library_titles: new FakeTable(() => ({
      id: undefined,
      language: 'en',
      version: 1,
      ...stamp(),
    })),
    library_copies: new FakeTable(
      () => ({
        id: undefined,
        condition: 'good',
        custody_state: 'AVAILABLE',
        version: 1,
        retired_at: null,
        generated: false,
        ...stamp(),
      }),
      [
        [
          'library_copies_identifier_key',
          ['tenant_id', 'organization_id', 'copy_identifier'],
        ],
      ],
    ),
    library_licences: new FakeTable(() => ({
      id: undefined,
      version: 1,
      ...stamp(),
    })),
    library_custody_transitions: new FakeTable(
      () => ({ id: undefined, occurred_at: NOW() }),
      [
        ['library_custody_transitions_intent_key', ['tenant_id', 'intent_id']],
        [
          'library_custody_one_commit_per_version',
          ['tenant_id', 'target_kind', 'target_id', 'resulting_version'],
          (r) => r.outcome === 'COMMITTED',
        ],
      ],
    ),
    library_reservations: new FakeTable(
      () => ({
        id: undefined,
        reservation_date: NOW(),
        status: 'active',
        book_id: null,
        student_id: null,
        staff_id: null,
        ...stamp(),
      }),
      [
        [
          'library_reservations_one_active_copy',
          ['tenant_id', 'organization_id', 'target_id'],
          (r) => r.target_kind === 'COPY' && r.status === 'active',
        ],
        ['library_reservations_tenant_intent_key', ['tenant_id', 'intent_id']],
      ],
    ),
    library_loans: new FakeTable(
      () => ({
        id: undefined,
        loaned_at: NOW(),
        returned_at: null,
        returned_by: null,
        return_intent_id: null,
        return_condition: null,
        condition_disputed: false,
        condition_note: null,
        reservation_id: null,
        ...stamp(),
      }),
      [
        [
          'library_loans_one_open_per_copy',
          ['tenant_id', 'organization_id', 'copy_id'],
          (r) => r.returned_at === null,
        ],
        ['library_loans_intent_key', ['tenant_id', 'intent_id']],
        ['library_loans_return_intent_key', ['tenant_id', 'return_intent_id']],
      ],
    ),
    library_losses: new FakeTable(() => ({
      id: undefined,
      latest_version: 1,
      state: 'RECORDED',
      ...stamp(),
    })),
    library_loss_versions: new FakeTable(
      () => ({
        id: undefined,
        reviewed_by: null,
        review_decision: null,
        supersedes_version: null,
        created_at: NOW(),
      }),
      [
        ['library_loss_versions_version_key', ['loss_id', 'version']],
        ['library_loss_versions_intent_key', ['tenant_id', 'intent_id']],
      ],
    ),
    library_fine_policy_versions: new FakeTable(
      () => ({ id: undefined, created_at: NOW() }),
      [['policy_key', ['tenant_id', 'organization_id', 'policy_version']]],
    ),
    library_fine_obligations: new FakeTable(
      () => ({
        id: undefined,
        state: 'ASSESSED',
        version: 1,
        assessed_at: NOW(),
        reason: null,
        loan_id: null,
        ...stamp(),
      }),
      [['library_fine_obligations_intent_key', ['tenant_id', 'intent_id']]],
    ),
    library_fine_appeals: new FakeTable(
      () => ({
        id: undefined,
        state: 'OPEN',
        late: false,
        filed_at: NOW(),
        decision: null,
        decision_reasoning: null,
        decided_by: null,
        decided_at: null,
        correction_ledger_ref: null,
        decision_intent_id: null,
        ...stamp(),
      }),
      [
        [
          'library_fine_appeals_one_open_per_fine',
          ['tenant_id', 'organization_id', 'fine_id'],
          (r) => r.state === 'OPEN',
        ],
        [
          'library_fine_appeals_filed_intent_key',
          ['tenant_id', 'filed_intent_id'],
        ],
      ],
    ),
    library_intents: new FakeTable(
      () => ({
        outcome: 'PENDING',
        result_ref: null,
        reason: null,
        ...stamp(),
      }),
      [['library_intents_pkey', ['tenant_id', 'intent_id']]],
    ),
    audit_logs: new FakeTable(() => ({ id: undefined, created_at: NOW() })),
    tenants: new FakeTable(() => ({})),
    organizations: new FakeTable(() => ({})),
    students: new FakeTable(() => ({ deleted_at: null })),
    staff: new FakeTable(() => ({ deleted_at: null })),
    user_roles: new FakeTable(() => ({})),
    schools: new FakeTable(() => ({})),
  };
  for (const [name, rows] of Object.entries(seed))
    T[name as keyof typeof T].rows.push(...(rows as FakeRow[]));

  const client = (undo: Array<() => void>) => {
    const c: FakeRow = {};
    for (const name of Object.keys(T))
      c[name] = T[name as keyof typeof T].api(undo);
    // Raw SQL is only used to lock rows; report the borrower as live when it exists.
    c.$queryRaw = async (sql: any) => {
      const [id, tenant, org] = sql.values ?? [];
      const table = /public\.staff/.test(sql.strings.join('?'))
        ? T.staff
        : /public\.students/.test(sql.strings.join('?'))
          ? T.students
          : null;
      if (!table) return [];
      return table.rows.some(
        (r) =>
          r.id === id &&
          r.tenant_id === tenant &&
          r.organization_id === org &&
          r.deleted_at == null,
      )
        ? [{ id }]
        : [];
    };
    return c;
  };

  const prisma: FakeRow = client([]);
  prisma.$transaction = async (fn: (tx: FakeRow) => Promise<any>) => {
    const undo: Array<() => void> = [];
    try {
      return await fn(client(undo));
    } catch (error) {
      undo.reverse().forEach((revert) => revert());
      throw error;
    }
  };
  return { prisma, tables: T };
}

// ===========================================================================
// BPA-LIBRARY (feature 23) D4: fine obligations and appeals composed with the
// loss and loan primitives, over the in-memory database.
// ===========================================================================
describe('Library D4 joined journey', () => {
  const TENANT = 'a0000000-0000-4000-8000-000000000001';
  const S1 = 'a1000000-0000-4000-8000-000000000001';
  const LIBRARIAN = 'c1000000-0000-4000-8000-000000000001';
  const DUAL = 'c1000000-0000-4000-8000-000000000002';
  const HEAD = 'c2000000-0000-4000-8000-000000000001';
  const LEARNER_USER = 'c3000000-0000-4000-8000-000000000001';
  const TEACHER_USER = 'c4000000-0000-4000-8000-000000000001';
  const LEARNER = '51000000-0000-4000-8000-000000000001';
  const TEACHER = '52000000-0000-4000-8000-000000000001';
  const librarian = { tenantId: TENANT, userId: LIBRARIAN };
  const dual = { tenantId: TENANT, userId: DUAL };
  const head = { tenantId: TENANT, userId: HEAD };
  const learner = { tenantId: TENANT, userId: LEARNER_USER };
  const teacher = { tenantId: TENANT, userId: TEACHER_USER };
  const START = new Date('2026-05-04T08:00:00.000Z');
  const CLOCK = {
    now: START,
    doNotFake: [
      'nextTick',
      'setImmediate',
      'clearImmediate',
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'queueMicrotask',
    ],
  } as const;

  let db: ReturnType<typeof createFakeLibraryDb>;
  let prisma: PrismaService;
  let ledger: ReturnType<typeof makeLedger>;
  let counter = 0;
  const intent = () =>
    `e0000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;

  function makeLedger() {
    const refs = new Map<string, string>();
    return {
      postObligation: jest.fn(async (input: any) => {
        if (!refs.has(input.idempotencyKey))
          refs.set(input.idempotencyKey, `LED-${refs.size + 1}`);
        return { ledgerRef: refs.get(input.idempotencyKey) as string };
      }),
      holdCollection: jest.fn(async () => undefined),
      releaseHold: jest.fn(async () => undefined),
      reverseObligation: jest.fn(async (input: any) => ({
        correctionRef: `REV-${input.ledgerRef}`,
      })),
    };
  }

  let loan: any;
  let copy: any;
  const policyRow = (overrides: Record<string, unknown> = {}) => ({
    tenant_id: TENANT,
    organization_id: S1,
    policy_version: '2026-T1',
    currency: 'KES',
    cap_minor: 50000,
    appeal_window_days: 7,
    late_appeal_rule: 'ACCEPT_FOR_REVIEW',
    approved_at: new Date('2026-01-05T08:00:00.000Z'),
    approved_by: HEAD,
    ...overrides,
  });
  const rowsOf = (
    table: keyof ReturnType<typeof createFakeLibraryDb>['tables'],
  ) => db.tables[table].rows;

  beforeEach(async () => {
    jest.useFakeTimers(CLOCK as any);
    counter = 0;
    const role = (user_id: string, r: string) => ({
      user_id,
      tenant_id: TENANT,
      organization_id: S1,
      role: r,
    });
    db = createFakeLibraryDb({
      tenants: [{ id: TENANT, currency: 'KES', timezone: 'Africa/Nairobi' }],
      organizations: [{ id: S1, tenant_id: TENANT, type: 'school' }],
      students: [
        {
          id: LEARNER,
          tenant_id: TENANT,
          organization_id: S1,
          profile_id: LEARNER_USER,
        },
      ],
      staff: [
        {
          id: TEACHER,
          tenant_id: TENANT,
          organization_id: S1,
          user_id: TEACHER_USER,
        },
      ],
      user_roles: [
        role(LIBRARIAN, 'librarian'),
        role(DUAL, 'librarian'),
        role(DUAL, 'principal'),
        role(HEAD, 'principal'),
        role(LEARNER_USER, 'student'),
        role(TEACHER_USER, 'teacher'),
      ],
      library_fine_policy_versions: [
        policyRow(),
        policyRow({ policy_version: '2026-R', late_appeal_rule: 'REFUSE' }),
      ],
    });
    prisma = db.prisma as unknown as PrismaService;
    ledger = makeLedger();
    const title = await db.prisma.library_titles.create({
      data: {
        tenant_id: TENANT,
        organization_id: S1,
        title: 'Things Fall Apart',
        category: 'fiction',
      },
    });
    copy = await db.prisma.library_copies.create({
      data: {
        tenant_id: TENANT,
        organization_id: S1,
        title_id: title.id,
        copy_identifier: 'C-001',
        custody_state: 'ON_LOAN',
        version: 2,
      },
    });
    loan = await db.prisma.library_loans.create({
      data: {
        tenant_id: TENANT,
        organization_id: S1,
        copy_id: copy.id,
        borrower_type: 'student',
        borrower_id: LEARNER,
        due_on: new Date('2026-04-20'),
        loaned_by: LIBRARIAN,
        intent_id: intent(),
      },
    });
  });

  afterEach(() => jest.useRealTimers());

  const assess = (actor: any, extra: Record<string, unknown> = {}) =>
    assessLibraryFine(prisma, ledger as any, actor, {
      intent_id: intent(),
      source_kind: 'LOAN',
      source_id: loan.id,
      amount_minor: 3000,
      currency: 'KES',
      policy_version: '2026-T1',
      ...extra,
    } as any);
  const appeal = (
    actor: any,
    fineId: string,
    reasoning = 'I returned it on time',
  ) =>
    fileLibraryFineAppeal(prisma, ledger as any, actor, fineId, {
      intent_id: intent(),
      reasoning,
    } as any);
  const decide = (
    actor: any,
    fineId: string,
    decision: 'UPHOLD' | 'REVERSE',
    reasoning = 'Reviewed the desk record',
  ) =>
    decideLibraryFineAppeal(prisma, ledger as any, actor, fineId, {
      intent_id: intent(),
      decision,
      reasoning,
    } as any);
  const refusal = async (promise: Promise<unknown>) =>
    (await promise.then(
      () => null,
      (e) => e,
    )) as any;

  it('BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance', async () => {
    // Recording a loss is a custody fact: no obligation, no ledger call, no balance.
    const loss = await recordLibraryLoss(prisma, librarian, {
      intent_id: intent(),
      copy_id: copy.id,
      loan_id: loan.id,
      kind: 'LOST',
      notes: 'Borrower reports it lost',
    } as any);
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(ledger.postObligation).not.toHaveBeenCalled();

    // An unreviewed loss is not an eligible source.
    let refused = await refusal(
      assess(librarian, { source_kind: 'LOSS', source_id: loss.id }),
    );
    expect(refused.response.code).toBe('LIBRARY.FINE.SOURCE_NOT_ELIGIBLE');
    await reviewLibraryLoss(prisma, head, loss.id, {
      intent_id: intent(),
      expected_version: 1,
      decision: 'CONFIRM',
      notes: 'Confirmed at the desk',
    } as any);

    // No approved policy version, a currency mismatch and no headroom all refuse (422).
    for (const [extra, code] of [
      [
        { source_kind: 'LOSS', source_id: loss.id, policy_version: '2025-T9' },
        'LIBRARY.FINE.NO_APPROVED_POLICY_VERSION',
      ],
      [
        { source_kind: 'LOSS', source_id: loss.id, currency: 'USD' },
        'LIBRARY.FINE.CURRENCY_MISMATCH',
      ],
      [
        { source_kind: 'LOSS', source_id: loss.id, amount_minor: 50001 },
        'LIBRARY.FINE.NO_HEADROOM',
      ],
    ] as const) {
      refused = await refusal(assess(librarian, extra));
      expect(refused.getStatus()).toBe(422);
      expect(refused.response.code).toBe(code);
    }
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(ledger.postObligation).not.toHaveBeenCalled();

    // The obligation is created through the ledger, bound to currency, policy and source.
    const intentId = intent();
    const fine = await assess(librarian, {
      intent_id: intentId,
      source_kind: 'LOSS',
      source_id: loss.id,
    });
    expect(fine).toMatchObject({
      amount: '30.00',
      amount_minor: 3000,
      currency: 'KES',
      policy_version: '2026-T1',
      ledger_ref: 'LED-1',
      state: 'ASSESSED',
      source_kind: 'LOSS',
    });
    expect(ledger.postObligation).toHaveBeenCalledWith(
      expect.objectContaining({
        currency: 'KES',
        amountMinor: 3000,
        policyVersion: '2026-T1',
        sourceRef: `LOSS:${loss.id}`,
        idempotencyKey: intentId,
      }),
    );
    // A retry returns the same obligation and posts nothing twice.
    const replay = await assess(librarian, {
      intent_id: intentId,
      source_kind: 'LOSS',
      source_id: loss.id,
    });
    expect(replay.id).toBe(fine.id);
    expect(ledger.postObligation).toHaveBeenCalledTimes(1);
    expect(rowsOf('library_fine_obligations')).toHaveLength(1);

    // Headroom is shared by every assessment on the source.
    refused = await refusal(
      assess(librarian, {
        source_kind: 'LOSS',
        source_id: loss.id,
        amount_minor: 47001,
      }),
    );
    expect(refused.response.code).toBe('LIBRARY.FINE.NO_HEADROOM');
    await expect(
      assess(librarian, {
        source_kind: 'LOSS',
        source_id: loss.id,
        amount_minor: 47000,
      }),
    ).resolves.toMatchObject({ amount_minor: 47000 });
    // The fine never blocks the return of the copy.
    await expect(
      recordLibraryReturn(prisma, librarian, loan.id, {
        intent_id: intent(),
      } as any),
    ).resolves.toMatchObject({ returned_at: expect.any(String) });
  });

  it('BP-LIBRARY-FINE-APPEAL-AC-001 a timely appeal preserves disputed value', async () => {
    const fine = await assess(dual);
    const day = (n: number) => new Date(START.getTime() + n * 86_400_000);

    // The borrower appeals inside the window; the value is preserved and held.
    jest.setSystemTime(day(6));
    const filed = await appeal(learner, fine.id);
    expect(filed).toMatchObject({
      state: 'OPEN',
      late: false,
      disputed_amount: '30.00',
      currency: 'KES',
    });
    expect(rowsOf('library_fine_obligations')[0]).toMatchObject({
      state: 'DISPUTED',
      amount_minor: 3000,
    });
    expect(ledger.holdCollection).toHaveBeenCalledWith(
      expect.objectContaining({ ledgerRef: 'LED-1' }),
    );
    // Only the borrower has standing; a second appeal is refused while one is open.
    expect((await refusal(appeal(teacher, fine.id))).getStatus()).toBe(404);
    expect((await refusal(appeal(learner, fine.id))).response.code).toBe(
      'LIBRARY.APPEAL.NOT_APPEALABLE',
    );

    // A role label cannot decide; the assessor cannot decide even holding the capability.
    expect(
      (await refusal(decide(librarian, fine.id, 'REVERSE'))).getStatus(),
    ).toBe(403);
    expect(
      (await refusal(decide(dual, fine.id, 'REVERSE'))).response.code,
    ).toBe('LIBRARY.APPEAL.ASSESSOR_CANNOT_DECIDE');
    expect(rowsOf('library_fine_appeals')[0].state).toBe('OPEN');

    // A distinct authorised reviewer reverses: a correction is APPENDED, nothing is rewritten.
    const decided = await decide(
      head,
      fine.id,
      'REVERSE',
      'The return was recorded on time',
    );
    expect(decided).toMatchObject({
      state: 'DECIDED',
      decision: 'REVERSED',
      decision_reasoning: 'The return was recorded on time',
      disputed_amount: '30.00',
    });
    expect(ledger.reverseObligation).toHaveBeenCalledTimes(1);
    expect(rowsOf('library_fine_appeals')[0]).toMatchObject({
      disputed_amount_minor: 3000,
      correction_ledger_ref: 'REV-LED-1',
      decided_by: HEAD,
    });
    expect(rowsOf('library_fine_obligations')[0]).toMatchObject({
      state: 'REVERSED',
      amount_minor: 3000,
      ledger_ref: 'LED-1',
    });
    expect(rowsOf('audit_logs').map((a) => a.action)).toEqual(
      expect.arrayContaining([
        'library.fine.assessed',
        'library.appeal.filed',
        'library.appeal.decided',
        'library.appeal.reversed',
      ]),
    );

    // Upholding releases the hold and keeps the amount.
    const second = await assess(dual, { amount_minor: 1000 });
    await appeal(learner, second.id);
    await decide(head, second.id, 'UPHOLD');
    expect(ledger.releaseHold).toHaveBeenCalledTimes(1);
    expect(
      rowsOf('library_fine_obligations').find((o) => o.id === second.id),
    ).toMatchObject({ state: 'ASSESSED', amount_minor: 1000 });

    // After the window the policy's own late-appeal rule applies, never a code default.
    const late = await assess(dual, { amount_minor: 500 });
    const refusedFine = await assess(dual, {
      amount_minor: 400,
      policy_version: '2026-R',
    });
    jest.setSystemTime(day(20));
    expect(await appeal(learner, late.id)).toMatchObject({
      late: true,
      state: 'OPEN',
    });
    expect((await refusal(appeal(learner, refusedFine.id))).response.code).toBe(
      'LIBRARY.APPEAL.WINDOW_CLOSED',
    );
  });

  it('shows a caller with no role in the fine school the same not-found as an unknown fine', async () => {
    const fine = await assess(librarian);
    // A school-B learner (same tenant) holds a role only in another school.
    const outsiderUser = 'c5000000-0000-4000-8000-000000000001';
    db.tables.user_roles.rows.push({
      user_id: outsiderUser,
      tenant_id: TENANT,
      organization_id: 'b2000000-0000-4000-8000-000000000002',
      role: 'student',
    });
    const outsider = { tenantId: TENANT, userId: outsiderUser };
    const foreign = await refusal(appeal(outsider, fine.id));
    const unknown = await refusal(
      appeal(outsider, 'ffffffff-ffff-4fff-8fff-ffffffffffff'),
    );
    expect(foreign.getStatus()).toBe(404);
    expect(foreign.response).toEqual(unknown.response);
    expect(rowsOf('library_fine_appeals')).toHaveLength(0);
    expect(rowsOf('library_fine_obligations')[0].state).toBe('ASSESSED');
  });

  // -------------------------------------------------------------------------
  // Supporting cases: one refusal, replay or race branch each. "Between the
  // check and the transaction" is modelled by a hook that lets a competing
  // writer commit exactly there, which the real database serialises with row
  // locks and the in-memory stand-in cannot.
  // -------------------------------------------------------------------------
  const NO_SUCH_ID = 'f0000000-0000-4000-8000-0000000000aa';
  // Patches the root client's delegate: the pre-checks read through it.
  const afterFirstRead = (
    tableName: string,
    method: string,
    competing: () => void,
  ) => {
    const delegate = db.prisma[tableName];
    const original = delegate[method];
    let fired = false;
    delegate[method] = async (...args: any[]) => {
      const seen = await original(...args);
      if (!fired) {
        fired = true;
        competing();
      }
      return seen;
    };
    return () => {
      delegate[method] = original;
    };
  };

  it('the unbound ledger fails closed and leaves no obligation or intent behind', async () => {
    const closed = new UnavailableLibraryFineLedger();
    const refused = await refusal(
      assessLibraryFine(prisma, closed as any, librarian, {
        intent_id: intent(),
        source_kind: 'LOAN',
        source_id: loan.id,
        amount_minor: 3000,
        currency: 'KES',
        policy_version: '2026-T1',
      } as any),
    );
    expect(refused).toBeInstanceOf(ServiceUnavailableException);
    expect(refused.response.code).toBe('LIBRARY.FINE.LEDGER_UNAVAILABLE');
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(rowsOf('library_intents')).toHaveLength(0);
    const calls = [
      () => closed.postObligation(),
      () => closed.holdCollection(),
      () => closed.releaseHold(),
      () => closed.reverseObligation(),
    ];
    for (const call of calls) {
      await expect(call()).rejects.toBeInstanceOf(ServiceUnavailableException);
    }
  });

  it('an unknown loss is not found, and a loss with no loan has no borrower to charge', async () => {
    expect(
      await refusal(
        assess(librarian, { source_kind: 'LOSS', source_id: NO_SUCH_ID }),
      ),
    ).toBeInstanceOf(NotFoundException);
    const loss = await recordLibraryLoss(prisma, librarian, {
      intent_id: intent(),
      copy_id: copy.id,
      kind: 'LOST',
      notes: 'Reported missing at inventory',
    } as any);
    await reviewLibraryLoss(prisma, head, loss.id, {
      intent_id: intent(),
      expected_version: 1,
      decision: 'CONFIRM',
      notes: 'Confirmed at the desk',
    } as any);
    const refused = await refusal(
      assess(librarian, { source_kind: 'LOSS', source_id: loss.id }),
    );
    expect(refused.getStatus()).toBe(422);
    expect(refused.response.code).toBe('LIBRARY.FINE.LOSS_HAS_NO_BORROWER');
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
  });

  it('headroom spent by a competing assessor before the transaction posts nothing to the ledger', async () => {
    const restore = afterFirstRead(
      'library_fine_obligations',
      'aggregate',
      () =>
        rowsOf('library_fine_obligations').push({
          id: 'f1000000-0000-4000-8000-000000000001',
          tenant_id: TENANT,
          organization_id: S1,
          source_kind: 'LOAN',
          source_id: loan.id,
          borrower_type: 'student',
          borrower_id: LEARNER,
          amount_minor: 30000,
          currency: 'KES',
          policy_version: '2026-T1',
          ledger_ref: 'LED-OTHER',
          state: 'ASSESSED',
          version: 1,
          assessed_by: DUAL,
          assessed_at: START,
          intent_id: intent(),
        }),
    );
    const refused = await refusal(
      assess(librarian, { amount_minor: 30000 }),
    ).finally(restore);
    expect(refused.getStatus()).toBe(409);
    expect(refused.response.code).toBe('LIBRARY.FINE.NO_HEADROOM');
    expect(rowsOf('library_fine_obligations')).toHaveLength(1);
    expect(ledger.postObligation).not.toHaveBeenCalled();
  });

  it('an appeal, and its decision, answer a retry with the first result', async () => {
    const fine = await assess(librarian);
    const filing = { intent_id: intent(), reasoning: 'I returned it on time' };
    const filed = await fileLibraryFineAppeal(
      prisma,
      ledger as any,
      learner,
      fine.id,
      filing as any,
    );
    const filedAgain = await fileLibraryFineAppeal(
      prisma,
      ledger as any,
      learner,
      fine.id,
      filing as any,
    );
    expect(filedAgain.id).toBe(filed.id);
    expect(ledger.holdCollection).toHaveBeenCalledTimes(1);
    // The appeal window has long closed by the time the acknowledgement is retried.
    jest.setSystemTime(new Date('2026-07-30T08:00:00.000Z'));
    const filedLate = await fileLibraryFineAppeal(
      prisma,
      ledger as any,
      learner,
      fine.id,
      filing as any,
    );
    expect(filedLate.id).toBe(filed.id);
    jest.setSystemTime(START);

    const decision = {
      intent_id: intent(),
      decision: 'REVERSE',
      reasoning: 'The return was recorded on time',
    };
    const decided = await decideLibraryFineAppeal(
      prisma,
      ledger as any,
      head,
      fine.id,
      decision as any,
    );
    const decidedAgain = await decideLibraryFineAppeal(
      prisma,
      ledger as any,
      head,
      fine.id,
      decision as any,
    );
    expect(decidedAgain).toEqual(decided);
    expect(ledger.reverseObligation).toHaveBeenCalledTimes(1);
    expect(rowsOf('library_fine_appeals')).toHaveLength(1);
  });

  it('an appeal needs the approved policy version its window comes from', async () => {
    const fine = await assess(librarian);
    rowsOf('library_fine_policy_versions').length = 0;
    const refused = await refusal(appeal(learner, fine.id));
    expect(refused.getStatus()).toBe(422);
    expect(refused.response.code).toBe(
      'LIBRARY.FINE.NO_APPROVED_POLICY_VERSION',
    );
    expect(rowsOf('library_fine_appeals')).toHaveLength(0);
    expect(rowsOf('library_fine_obligations')[0].state).toBe('ASSESSED');
  });

  it('there is nothing to decide until an appeal is open', async () => {
    const fine = await assess(librarian);
    const refused = await refusal(decide(head, fine.id, 'UPHOLD'));
    expect(refused).toBeInstanceOf(ConflictException);
    expect(refused.response.code).toBe('LIBRARY.APPEAL.NONE_OPEN');
    expect(ledger.releaseHold).not.toHaveBeenCalled();
    expect(ledger.reverseObligation).not.toHaveBeenCalled();
  });

  it('an appeal decided by someone else first is not decided twice', async () => {
    const fine = await assess(librarian);
    await appeal(learner, fine.id);
    const restore = afterFirstRead('library_fine_appeals', 'findFirst', () => {
      rowsOf('library_fine_appeals')[0].state = 'DECIDED';
    });
    const refused = await refusal(decide(head, fine.id, 'REVERSE')).finally(
      restore,
    );
    expect(refused).toBeInstanceOf(ConflictException);
    expect(refused.response.code).toBe('LIBRARY.APPEAL.ALREADY_DECIDED');
    expect(ledger.reverseObligation).not.toHaveBeenCalled();
    expect(rowsOf('library_fine_obligations')[0].state).toBe('DISPUTED');
  });

  it('a failure of the role store is not disguised as a missing fine', async () => {
    const fine = await assess(librarian);
    const outage = new Error('role store unavailable');
    const spy = jest
      .spyOn(db.prisma.user_roles, 'findMany')
      .mockRejectedValueOnce(outage);
    try {
      await expect(appeal(learner, fine.id)).rejects.toBe(outage);
    } finally {
      spy.mockRestore();
    }
    expect(rowsOf('library_fine_appeals')).toHaveLength(0);
  });

  it('a retried assessment or appeal whose result has since disappeared is a not-found, never a server error', async () => {
    const assessment = {
      intent_id: intent(),
      source_kind: 'LOAN',
      source_id: loan.id,
      amount_minor: 3000,
      currency: 'KES',
      policy_version: '2026-T1',
    } as any;
    const fine = await assessLibraryFine(
      prisma,
      ledger as any,
      librarian,
      assessment,
    );
    const filing = { intent_id: intent(), reasoning: 'I returned it on time' };
    await fileLibraryFineAppeal(
      prisma,
      ledger as any,
      learner,
      fine.id,
      filing as any,
    );

    rowsOf('library_fine_appeals').length = 0;
    await expect(
      fileLibraryFineAppeal(
        prisma,
        ledger as any,
        learner,
        fine.id,
        filing as any,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    rowsOf('library_fine_obligations').length = 0;
    await expect(
      assessLibraryFine(prisma, ledger as any, librarian, assessment),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('a retried assessment returns the first obligation even though it consumed the whole headroom', async () => {
    const request = {
      intent_id: intent(),
      source_kind: 'LOAN',
      source_id: loan.id,
      amount_minor: 50000,
      currency: 'KES',
      policy_version: '2026-T1',
    } as any;
    const first = await assessLibraryFine(
      prisma,
      ledger as any,
      librarian,
      request,
    );
    // The cap is spent; a fresh request for any amount is now refused...
    expect(
      (await refusal(assess(librarian, { amount_minor: 1 }))).response.code,
    ).toBe('LIBRARY.FINE.NO_HEADROOM');
    // ...but the retry of the request that spent it still resolves to its obligation.
    const again = await assessLibraryFine(
      prisma,
      ledger as any,
      librarian,
      request,
    );
    expect(again.id).toBe(first.id);
    expect(rowsOf('library_fine_obligations')).toHaveLength(1);
    expect(ledger.postObligation).toHaveBeenCalledTimes(1);
  });

  it('a retried appeal returns the first appeal even after a refusing policy window has closed', async () => {
    const fine = await assess(librarian, {
      amount_minor: 1000,
      policy_version: '2026-R',
    });
    const filing = { intent_id: intent(), reasoning: 'I returned it on time' };
    const filed = await fileLibraryFineAppeal(
      prisma,
      ledger as any,
      learner,
      fine.id,
      filing as any,
    );
    jest.setSystemTime(new Date('2026-07-30T08:00:00.000Z'));
    // A new request is now refused by the policy's own rule...
    const fresh = await refusal(appeal(learner, fine.id));
    expect(fresh.response.code).toBe('LIBRARY.APPEAL.WINDOW_CLOSED');
    // ...yet the retry of the one that was filed in time resolves to it.
    const again = await fileLibraryFineAppeal(
      prisma,
      ledger as any,
      learner,
      fine.id,
      filing as any,
    );
    expect(again.id).toBe(filed.id);
    expect(rowsOf('library_fine_appeals')).toHaveLength(1);
  });
});

describe('BPA-LIBRARY pending-migration fixtures', () => {
  it('[PENDING MIGRATION — NOT DEPLOYED: library_titles] [PENDING MIGRATION — NOT DEPLOYED: library_copies] [PENDING MIGRATION — NOT DEPLOYED: library_licences] [PENDING MIGRATION — NOT DEPLOYED: library_custody_transitions] [PENDING MIGRATION — NOT DEPLOYED: library_loans] [PENDING MIGRATION — NOT DEPLOYED: library_losses] [PENDING MIGRATION — NOT DEPLOYED: library_loss_versions] [PENDING MIGRATION — NOT DEPLOYED: library_fine_policy_versions] [PENDING MIGRATION — NOT DEPLOYED: library_fine_obligations] [PENDING MIGRATION — NOT DEPLOYED: library_fine_appeals] [PENDING MIGRATION — NOT DEPLOYED: library_intents] every table this fixture models is a real Prisma model', () => {
    const models = Object.values(Prisma.ModelName) as string[];
    for (const name of Object.keys(createFakeLibraryDb().tables)) {
      expect(models).toContain(name);
    }
  });
});
