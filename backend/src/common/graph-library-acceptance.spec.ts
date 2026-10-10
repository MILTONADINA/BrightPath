import request from 'supertest';
import { randomUUID } from 'crypto';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ParentChildGuard } from './guards/parent-child.guard';
import { ReleaseAdmissionGuard } from './guards/release-admission.guard';
import { LibraryController } from '../library/library.controller';
import { LibraryCirculationController } from '../library/library-circulation.controller';
import { LibraryStudentController } from '../library/library-student.controller';
import { LibraryFinesController } from '../library/library-fines.controller';
import { LibraryService } from '../library/library.service';
import { LibraryBooksService } from '../library/library-books.service';
import { LibraryCirculationService } from '../library/library-circulation.service';
import { LibraryBorrowingsService } from '../library/library-borrowings.service';
import {
  LIBRARY_FINE_LEDGER,
  UnavailableLibraryFineLedger,
} from '../library/library-fine-transitions.helper';
import {
  LIBRARY_OPERATIONS,
  isLibraryOperationAdmitted,
} from './graph-library-policy-helper';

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
// BPA-LIBRARY (feature 23) D5: acceptance. The real controllers, DTO pipe,
// RolesGuard, services and helpers run behind HTTP; only authentication (a
// header carrying the verified user) and the database (an in-memory stand-in
// with the migration's indexes) are substituted. Adverse cases are refused with
// the registered status and leave no partial effect; concurrency is exercised
// by genuinely interleaved requests, in stress loops.
// ===========================================================================
const TENANT = 'a0000000-0000-4000-8000-000000000001';
const S1 = 'a1000000-0000-4000-8000-000000000001';
const S2 = 'a2000000-0000-4000-8000-000000000001';
const LIBRARIAN = 'c1000000-0000-4000-8000-000000000001';
const LIBRARIAN_S2 = 'c1000000-0000-4000-8000-000000000009';
const DUAL = 'c1000000-0000-4000-8000-000000000002';
const HEAD = 'c2000000-0000-4000-8000-000000000001';
const LEARNER_USER = 'c3000000-0000-4000-8000-000000000001';
const TEACHER_USER = 'c4000000-0000-4000-8000-000000000001';
const LEARNERS = [1, 2, 3, 4].map(
  (n) => `51000000-0000-4000-8000-00000000000${n}`,
);
const LEARNER_S2 = '51000000-0000-4000-8000-000000000009';
const TEACHER = '52000000-0000-4000-8000-000000000001';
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

class AcceptanceAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp().getRequest();
    const user = http.headers['x-test-user'];
    if (typeof user !== 'string') throw new UnauthorizedException();
    http.user = { sub: user, userId: user, tenant_id: TENANT };
    return true;
  }
}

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

function seedDatabase() {
  const role = (user_id: string, organization_id: string, r: string) => ({
    user_id,
    tenant_id: TENANT,
    organization_id,
    role: r,
  });
  return createFakeLibraryDb({
    tenants: [{ id: TENANT, currency: 'KES', timezone: 'Africa/Nairobi' }],
    organizations: [
      { id: S1, tenant_id: TENANT, type: 'school' },
      { id: S2, tenant_id: TENANT, type: 'school' },
    ],
    students: [
      ...LEARNERS.map((id, i) => ({
        id,
        tenant_id: TENANT,
        organization_id: S1,
        profile_id: i === 0 ? LEARNER_USER : null,
      })),
      {
        id: LEARNER_S2,
        tenant_id: TENANT,
        organization_id: S2,
        profile_id: null,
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
      role(LIBRARIAN, S1, 'librarian'),
      role(LIBRARIAN_S2, S2, 'librarian'),
      role(DUAL, S1, 'librarian'),
      role(DUAL, S1, 'principal'),
      role(HEAD, S1, 'principal'),
      role(LEARNER_USER, S1, 'student'),
      role(TEACHER_USER, S1, 'teacher'),
    ],
    library_fine_policy_versions: [
      {
        tenant_id: TENANT,
        organization_id: S1,
        policy_version: '2026-T1',
        currency: 'KES',
        cap_minor: 50000,
        appeal_window_days: 7,
        late_appeal_rule: 'ACCEPT_FOR_REVIEW',
        approved_at: new Date('2026-01-05T08:00:00.000Z'),
        approved_by: HEAD,
      },
    ],
  });
}

describe('Library acceptance', () => {
  let app: INestApplication;
  let db: ReturnType<typeof createFakeLibraryDb>;
  let ledger: ReturnType<typeof makeLedger>;
  let counter = 0;
  const intent = () =>
    `e0000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;

  async function boot(ledgerProvider: unknown = undefined) {
    ledger = makeLedger();
    db = seedDatabase();
    const moduleRef = await Test.createTestingModule({
      controllers: [
        LibraryController,
        LibraryCirculationController,
        LibraryStudentController,
        LibraryFinesController,
      ],
      providers: [
        LibraryService,
        LibraryBooksService,
        LibraryCirculationService,
        LibraryBorrowingsService,
        { provide: PrismaService, useValue: db.prisma },
        { provide: LIBRARY_FINE_LEDGER, useValue: ledgerProvider ?? ledger },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useClass(AcceptanceAuthGuard)
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    // Listen once up front so concurrent requests share one bound server.
    await app.listen(0);
  }

  beforeEach(async () => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.useFakeTimers(CLOCK as any);
    counter = 0;
    FAKE_HOOKS.yieldOps = false;
    await boot();
  });

  afterEach(async () => {
    FAKE_HOOKS.yieldOps = false;
    jest.useRealTimers();
    jest.restoreAllMocks();
    await app.close();
  });

  const as = (user: string) => {
    const server = () => request(app.getHttpServer());
    return {
      get: (url: string) => server().get(url).set('x-test-user', user),
      post: (url: string, body?: object) =>
        server().post(url).set('x-test-user', user).send(body),
      patch: (url: string, body?: object) =>
        server().patch(url).set('x-test-user', user).send(body),
      delete: (url: string) => server().delete(url).set('x-test-user', user),
    };
  };
  const rowsOf = (
    table: keyof ReturnType<typeof createFakeLibraryDb>['tables'],
  ) => db.tables[table].rows;
  const ok = (res: request.Response, status: number) => {
    expect({ status: res.status, body: res.body }).toMatchObject({ status });
    return res.body;
  };
  const refused = (res: request.Response, status: number, code?: string) => {
    expect({ status: res.status, code: res.body?.code }).toEqual({
      status,
      code: code ?? res.body?.code,
    });
    return res.body;
  };
  const makeTitle = async (user = LIBRARIAN, extra: object = {}) =>
    ok(
      await as(user).post('/library/titles', {
        intent_id: intent(),
        title: 'Things Fall Apart',
        category: 'fiction',
        ...extra,
      }),
      201,
    );
  const makeCopy = async (
    titleId: string,
    identifier: string,
    user = LIBRARIAN,
  ) =>
    ok(
      await as(user).post('/library/copies', {
        intent_id: intent(),
        title_id: titleId,
        copy_identifier: identifier,
      }),
      201,
    );
  const lendBody = (
    copyId: string,
    borrowerId = LEARNERS[0],
    extra: object = {},
  ) => ({
    intent_id: intent(),
    copy_id: copyId,
    borrower_type: 'student',
    borrower_id: borrowerId,
    due_on: '2026-05-18',
    ...extra,
  });
  const lend = async (
    copyId: string,
    borrowerId = LEARNERS[0],
    extra: object = {},
  ) =>
    ok(
      await as(LIBRARIAN).post(
        '/library/loans',
        lendBody(copyId, borrowerId, extra),
      ),
      201,
    );
  const shelf = async (user = LIBRARIAN) =>
    ok(await as(user).get('/library/titles'), 200).data;
  const copyRow = (id: string) =>
    rowsOf('library_copies').find((r) => r.id === id) as any;
  const moves = (targetId: string, outcome = 'COMMITTED') =>
    rowsOf('library_custody_transitions').filter(
      (r) => r.target_id === targetId && r.outcome === outcome,
    );

  it('BP-LIBRARY-CATALOGUE-AC-001 changing bibliographic metadata creates no available physical copy', async () => {
    const title = await makeTitle();
    const first = await makeCopy(title.id, 'C-001');
    const second = await makeCopy(title.id, 'C-002');
    const loan = await lend(first.id);
    const hold = ok(
      await as(LIBRARIAN).post('/library/reservations', {
        intent_id: intent(),
        target_kind: 'COPY',
        target_id: second.id,
        borrower_type: 'student',
        borrower_id: LEARNERS[1],
        expires_at: '2026-05-06T08:00:00.000Z',
      }),
      201,
    );
    const before = (await shelf())[0].availability;
    expect(before).toMatchObject({
      available: 0,
      reserved: 1,
      on_loan: 1,
      circulating: 2,
    });
    const snapshot = JSON.stringify([
      rowsOf('library_copies'),
      rowsOf('library_licences'),
      rowsOf('library_loans'),
      rowsOf('library_reservations'),
      rowsOf('library_custody_transitions'),
    ]);

    const revise = (user: string, body: object, id = title.id) =>
      as(user).patch(`/library/titles/${id}`, body);
    const intentId = intent();
    const revised = ok(
      await revise(LIBRARIAN, {
        intent_id: intentId,
        expected_version: 1,
        title: 'Things Fall Apart (2nd ed.)',
      }),
      200,
    );
    expect(revised).toMatchObject({
      version: 2,
      title: 'Things Fall Apart (2nd ed.)',
    });
    // Copies, licences, loans, reservations and custody history are byte-for-byte untouched.
    expect(
      JSON.stringify([
        rowsOf('library_copies'),
        rowsOf('library_licences'),
        rowsOf('library_loans'),
        rowsOf('library_reservations'),
        rowsOf('library_custody_transitions'),
      ]),
    ).toBe(snapshot);
    expect((await shelf())[0].availability).toEqual(before);
    expect(rowsOf('library_loans')[0]).toMatchObject({
      id: loan.id,
      copy_id: first.id,
    });
    expect(rowsOf('library_reservations')[0]).toMatchObject({
      id: hold.id,
      target_id: second.id,
    });

    // A retry of the same request returns the same title and does not bump the version again.
    expect(
      ok(
        await revise(LIBRARIAN, {
          intent_id: intentId,
          expected_version: 1,
          title: 'Things Fall Apart (2nd ed.)',
        }),
        200,
      ),
    ).toMatchObject({ version: 2 });
    // Adverse: a stock field (400), a student (403), a sibling-school librarian (404), a stale edit (409).
    refused(
      await revise(LIBRARIAN, {
        intent_id: intent(),
        expected_version: 2,
        available_copies: 9,
      }),
      400,
    );
    refused(
      await revise(LEARNER_USER, {
        intent_id: intent(),
        expected_version: 2,
        title: 'x',
      }),
      403,
    );
    refused(
      await revise(LIBRARIAN_S2, {
        intent_id: intent(),
        expected_version: 2,
        title: 'x',
      }),
      404,
    );
    refused(
      await revise(LIBRARIAN, {
        intent_id: intent(),
        expected_version: 1,
        title: 'stale',
      }),
      409,
      'LIBRARY.TITLE.VERSION_STALE',
    );
    expect(rowsOf('library_titles')[0]).toMatchObject({
      title: 'Things Fall Apart (2nd ed.)',
      version: 2,
    });
    expect(rowsOf('library_copies')).toHaveLength(2);
  });

  it('BP-LIBRARY-COPY-REGISTER-AC-001 duplicated copy identifiers or wrong-school acquisition cannot', async () => {
    const title = await makeTitle();
    const foreign = await makeTitle(LIBRARIAN_S2, { title: 'Foreign' });
    const copy = await makeCopy(title.id, 'C-001');
    const register = (user: string, body: object) =>
      as(user).post('/library/copies', { intent_id: intent(), ...body });
    refused(
      await register(LIBRARIAN, {
        title_id: title.id,
        copy_identifier: 'c-001',
      }),
      409,
      'LIBRARY.COPY.DUPLICATE_IDENTIFIER',
    );
    // Wrong school: naming S2, or acquiring against an S2 title, is refused; the answer for a foreign id is uniform.
    refused(
      await register(LIBRARIAN, {
        title_id: title.id,
        copy_identifier: 'C-002',
        organization_id: S2,
      }),
      403,
    );
    expect(
      refused(
        await register(LIBRARIAN, {
          title_id: foreign.id,
          copy_identifier: 'C-003',
        }),
        404,
      ),
    ).toMatchObject({ message: 'Title not found' });
    // An identifier is unique per school, so S2 may use C-001 for itself.
    ok(
      await register(LIBRARIAN_S2, {
        title_id: foreign.id,
        copy_identifier: 'C-001',
      }),
      201,
    );
    expect(rowsOf('library_copies')).toHaveLength(2);
    expect((await shelf())[0].availability).toMatchObject({ available: 1 });

    // Twelve desks register the same identifier at once: exactly one copy exists afterwards.
    FAKE_HOOKS.yieldOps = true;
    const race = await Promise.all(
      Array.from({ length: 12 }, () =>
        register(LIBRARIAN, { title_id: title.id, copy_identifier: 'RACE-1' }),
      ),
    );
    FAKE_HOOKS.yieldOps = false;
    expect(race.filter((r) => r.status === 201)).toHaveLength(1);
    expect(race.filter((r) => r.status === 409)).toHaveLength(11);
    expect(
      rowsOf('library_copies').filter((c) => c.copy_identifier === 'RACE-1'),
    ).toHaveLength(1);

    // Retiring a copy that is on loan is refused and the loan stays open.
    const loan = await lend(copy.id);
    refused(
      await as(LIBRARIAN).post(`/library/copies/${copy.id}/retire`, {
        intent_id: intent(),
        expected_version: 2,
        reason: 'worn out',
      }),
      409,
      'LIBRARY.COPY.OPEN_LOAN',
    );
    expect(rowsOf('library_loans').find((l) => l.id === loan.id)).toMatchObject(
      { returned_at: null },
    );
    expect(copyRow(copy.id).custody_state).toBe('ON_LOAN');
  });

  it('BP-LIBRARY-CUSTODY-AC-001 two offline borrowers claim the same copy/licence: reconciliation', async () => {
    const title = await makeTitle();
    FAKE_HOOKS.yieldOps = true;
    // Thirty rounds of 2-4 devices syncing claims made against the same custody version.
    for (let round = 0; round < 30; round += 1) {
      FAKE_HOOKS.yieldOps = false;
      const copy = await makeCopy(title.id, `S-${round}`);
      FAKE_HOOKS.yieldOps = true;
      const claimants = LEARNERS.slice(0, 2 + (round % 3));
      const responses = await Promise.all(
        claimants.map((borrower) =>
          as(LIBRARIAN).post(
            '/library/loans',
            lendBody(copy.id, borrower, { expected_version: 1 }),
          ),
        ),
      );
      const winners = responses.filter((r) => r.status === 201);
      expect(winners).toHaveLength(1);
      expect(responses.filter((r) => r.status === 409)).toHaveLength(
        claimants.length - 1,
      );
      expect(
        rowsOf('library_loans').filter((l) => l.copy_id === copy.id),
      ).toHaveLength(1);
      expect(moves(copy.id).filter((m) => m.event === 'LOAN')).toHaveLength(1);
      expect(moves(copy.id, 'CONFLICTED')).toHaveLength(claimants.length - 1);
      // The conflict never becomes a fine, a loss or a block: the return still works.
      FAKE_HOOKS.yieldOps = false;
      ok(
        await as(LIBRARIAN).post(
          `/library/loans/${winners[0].body.id}/return`,
          { intent_id: intent() },
        ),
        201,
      );
      expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
    }
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(rowsOf('library_losses')).toHaveLength(0);

    // The last licence seat is arbitrated the same way.
    FAKE_HOOKS.yieldOps = false;
    const licence = ok(
      await as(LIBRARIAN).post('/library/licences', {
        intent_id: intent(),
        title_id: title.id,
        entitlement_ref: 'pub-1',
        concurrency_limit: 1,
        expires_at: '2026-12-31T00:00:00.000Z',
      }),
      201,
    );
    FAKE_HOOKS.yieldOps = true;
    const seats = await Promise.all(
      LEARNERS.slice(0, 3).map((borrower) =>
        as(LIBRARIAN).post('/library/reservations', {
          intent_id: intent(),
          target_kind: 'LICENCE',
          target_id: licence.id,
          borrower_type: 'student',
          borrower_id: borrower,
          expires_at: '2026-05-06T08:00:00.000Z',
          expected_version: 1,
        }),
      ),
    );
    FAKE_HOOKS.yieldOps = false;
    expect(seats.filter((r) => r.status === 201)).toHaveLength(1);
    expect(
      rowsOf('library_reservations').filter(
        (r) => r.target_kind === 'LICENCE' && r.status === 'active',
      ),
    ).toHaveLength(1);
    expect(moves(licence.id, 'CONFLICTED')).toHaveLength(2);
  });

  it('BP-LIBRARY-FINE-APPEAL-AC-001 a timely appeal preserves disputed value', async () => {
    const title = await makeTitle();
    const copy = await makeCopy(title.id, 'C-001');
    const loan = await lend(copy.id);
    const fine = ok(
      await as(DUAL).post('/library/fines', {
        intent_id: intent(),
        source_kind: 'LOAN',
        source_id: loan.id,
        amount_minor: 3000,
        currency: 'KES',
        policy_version: '2026-T1',
      }),
      201,
    );
    const day = (n: number) => new Date(START.getTime() + n * 86_400_000);

    jest.setSystemTime(day(6));
    const appealUrl = `/library/fines/${fine.id}/appeal`;
    // Only the borrower has standing.
    refused(
      await as(TEACHER_USER).post(appealUrl, {
        intent_id: intent(),
        reasoning: 'not mine',
      }),
      404,
    );
    const filed = ok(
      await as(LEARNER_USER).post(appealUrl, {
        intent_id: intent(),
        reasoning: 'I returned it on time',
      }),
      201,
    );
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
    refused(
      await as(LEARNER_USER).post(appealUrl, {
        intent_id: intent(),
        reasoning: 'again',
      }),
      409,
      'LIBRARY.APPEAL.NOT_APPEALABLE',
    );

    // A role label cannot decide, and the assessor cannot decide even with the capability.
    const decideUrl = `${appealUrl}/decision`;
    const decision = (decide = 'REVERSE') => ({
      intent_id: intent(),
      decision: decide,
      reasoning: 'Reviewed against the desk register',
    });
    refused(await as(LIBRARIAN).post(decideUrl, decision()), 403);
    refused(await as(LEARNER_USER).post(decideUrl, decision()), 403);
    refused(
      await as(DUAL).post(decideUrl, decision()),
      403,
      'LIBRARY.APPEAL.ASSESSOR_CANNOT_DECIDE',
    );
    expect(rowsOf('library_fine_appeals')[0].state).toBe('OPEN');
    // A reasoned decision by a distinct authorised reviewer appends a reversal.
    const decided = ok(await as(HEAD).post(decideUrl, decision()), 201);
    expect(decided).toMatchObject({
      state: 'DECIDED',
      decision: 'REVERSED',
      disputed_amount: '30.00',
    });
    expect(ledger.reverseObligation).toHaveBeenCalledTimes(1);
    expect(rowsOf('library_fine_obligations')[0]).toMatchObject({
      state: 'REVERSED',
      amount_minor: 3000,
      ledger_ref: 'LED-1',
    });
    expect(rowsOf('library_fine_appeals')[0]).toMatchObject({
      disputed_amount_minor: 3000,
      correction_ledger_ref: 'REV-LED-1',
      decided_by: HEAD,
    });
    // A late appeal follows the policy's own rule (accepted for review here), never a default.
    const late = ok(
      await as(DUAL).post('/library/fines', {
        intent_id: intent(),
        source_kind: 'LOAN',
        source_id: loan.id,
        amount_minor: 500,
        currency: 'KES',
        policy_version: '2026-T1',
      }),
      201,
    );
    jest.setSystemTime(day(30));
    expect(
      ok(
        await as(LEARNER_USER).post(`/library/fines/${late.id}/appeal`, {
          intent_id: intent(),
          reasoning: 'late',
        }),
        201,
      ),
    ).toMatchObject({ late: true });
  });

  it('BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance', async () => {
    const title = await makeTitle();
    const copy = await makeCopy(title.id, 'C-001');
    const loan = await lend(copy.id);
    const loss = ok(
      await as(LIBRARIAN).post('/library/losses', {
        intent_id: intent(),
        copy_id: copy.id,
        loan_id: loan.id,
        kind: 'LOST',
        notes: 'Reported lost',
      }),
      201,
    );
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(ledger.postObligation).not.toHaveBeenCalled();

    const assess = (body: object, user = LIBRARIAN) =>
      as(user).post('/library/fines', {
        intent_id: intent(),
        source_kind: 'LOSS',
        source_id: loss.id,
        amount_minor: 3000,
        currency: 'KES',
        policy_version: '2026-T1',
        ...body,
      });
    refused(await assess({}), 422, 'LIBRARY.FINE.SOURCE_NOT_ELIGIBLE');
    ok(
      await as(HEAD).post(`/library/losses/${loss.id}/review`, {
        intent_id: intent(),
        expected_version: 1,
        decision: 'CONFIRM',
        notes: 'Confirmed',
      }),
      201,
    );
    // 422 with no obligation: no approved policy, mixed currency, no headroom.
    refused(
      await assess({ policy_version: '2025-T9' }),
      422,
      'LIBRARY.FINE.NO_APPROVED_POLICY_VERSION',
    );
    refused(
      await assess({ currency: 'USD' }),
      422,
      'LIBRARY.FINE.CURRENCY_MISMATCH',
    );
    refused(
      await assess({ amount_minor: 50001 }),
      422,
      'LIBRARY.FINE.NO_HEADROOM',
    );
    // Not exact integer minor units, or a role without the capability: refused at the edge.
    refused(await assess({ amount_minor: 12.5 }), 400);
    refused(await assess({}, LEARNER_USER), 403);
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(ledger.postObligation).not.toHaveBeenCalled();

    const fine = ok(await assess({}), 201);
    expect(fine).toMatchObject({
      amount: '30.00',
      amount_minor: 3000,
      currency: 'KES',
      policy_version: '2026-T1',
      state: 'ASSESSED',
      ledger_ref: 'LED-1',
    });
    // Money is never a JSON number outside the integer minor units; the return is unaffected.
    expect(typeof fine.amount).toBe('string');
    ok(
      await as(LIBRARIAN).post(`/library/loans/${loan.id}/return`, {
        intent_id: intent(),
      }),
      201,
    );
    // Payment and waiver are no longer library routes.
    refused(await as(LIBRARIAN).post(`/library/fines/${fine.id}/pay`, {}), 404);
    refused(
      await as(LIBRARIAN).post(`/library/fines/${fine.id}/waive`, {
        reason: 'x',
      }),
      404,
    );
    // With no finance ledger bound the module fails closed: 503 and no obligation.
    await app.close();
    await boot(new UnavailableLibraryFineLedger());
    const t2 = await makeTitle();
    const c2 = await makeCopy(t2.id, 'C-001');
    const l2 = await lend(c2.id);
    const down = await as(LIBRARIAN).post('/library/fines', {
      intent_id: intent(),
      source_kind: 'LOAN',
      source_id: l2.id,
      amount_minor: 3000,
      currency: 'KES',
      policy_version: '2026-T1',
    });
    refused(down, 503, 'LIBRARY.FINE.LEDGER_UNAVAILABLE');
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
  });

  it('BP-LIBRARY-LICENCE-REGISTER-AC-001 a catalogue title or physical copy cannot imply digital use rights', async () => {
    const title = await makeTitle();
    const copy = await makeCopy(title.id, 'C-001');
    const seat = (user: string, extra: object = {}) =>
      as(user).post('/library/reservations', {
        intent_id: intent(),
        target_kind: 'LICENCE',
        target_id: copy.id,
        expires_at: '2026-05-06T08:00:00.000Z',
        ...extra,
      });
    // A title and a copy exist; a licence seat cannot be taken from either.
    refused(await seat(LEARNER_USER), 404);
    refused(await seat(LEARNER_USER, { target_id: title.id }), 404);
    expect(rowsOf('library_reservations')).toHaveLength(0);

    const register = (body: object) =>
      as(LIBRARIAN).post('/library/licences', {
        intent_id: intent(),
        title_id: title.id,
        entitlement_ref: 'pub-123',
        concurrency_limit: 2,
        expires_at: '2026-06-01T00:00:00.000Z',
        ...body,
      });
    refused(await register({ concurrency_limit: 0 }), 400);
    refused(
      await register({ expires_at: '2026-01-01T00:00:00.000Z' }),
      422,
      'LIBRARY.LICENCE.EXPIRY_NOT_FUTURE',
    );
    const licence = ok(await register({}), 201);
    const taken = (user: string, extra: object = {}) =>
      seat(user, { target_id: licence.id, ...extra });
    const first = ok(await taken(LEARNER_USER), 201);
    ok(await taken(TEACHER_USER), 201);
    // The third use is denied, the attempt is kept, and nothing is granted.
    refused(
      await taken(LIBRARIAN, {
        borrower_type: 'student',
        borrower_id: LEARNERS[1],
      }),
      409,
      'LIBRARY.LICENCE.EXHAUSTED',
    );
    expect(
      rowsOf('library_reservations').filter((r) => r.status === 'active'),
    ).toHaveLength(2);
    expect(moves(licence.id, 'CONFLICTED')).toHaveLength(1);
    // Past expiry new access is denied (410) while an open seat still reconciles.
    jest.setSystemTime(new Date('2026-06-02T08:00:00.000Z'));
    refused(
      await taken(LEARNER_USER, { expires_at: '2026-06-03T08:00:00.000Z' }),
      410,
      'LIBRARY.LICENCE.EXPIRED',
    );
    expect(
      ok(
        await as(LEARNER_USER).delete(
          `/library/reservations/${first.id}?intent_id=${intent()}`,
        ),
        200,
      ),
    ).toMatchObject({ status: 'cancelled' });
  });

  it('BP-LIBRARY-LOAN-AC-001 concurrent checkout cannot loan the same copy twice', async () => {
    const title = await makeTitle();
    // Twenty-five rounds of three terminals checking out the same copy at once.
    for (let round = 0; round < 25; round += 1) {
      const copy = await makeCopy(title.id, `L-${round}`);
      FAKE_HOOKS.yieldOps = true;
      const responses = await Promise.all(
        LEARNERS.slice(0, 3).map((borrower) =>
          as(LIBRARIAN).post('/library/loans', lendBody(copy.id, borrower)),
        ),
      );
      FAKE_HOOKS.yieldOps = false;
      expect(responses.filter((r) => r.status === 201)).toHaveLength(1);
      expect(responses.filter((r) => r.status === 409)).toHaveLength(2);
      expect(
        rowsOf('library_loans').filter((l) => l.copy_id === copy.id),
      ).toHaveLength(1);
      expect(moves(copy.id, 'CONFLICTED')).toHaveLength(2);
      // A delayed acknowledgement of the winning request resolves the same loan identity.
      const stored = rowsOf('library_loans').find(
        (l) => l.copy_id === copy.id,
      ) as any;
      const again = await as(LIBRARIAN).post(
        '/library/loans',
        lendBody(copy.id, stored.borrower_id, { intent_id: stored.intent_id }),
      );
      expect(ok(again, 201).id).toBe(stored.id);
    }
    // Wrong-school borrower, stale reservation and licence mismatch are refused.
    const copy = await makeCopy(title.id, 'X-1');
    refused(
      await as(LIBRARIAN).post('/library/loans', lendBody(copy.id, LEARNER_S2)),
      404,
    );
    const hold = ok(
      await as(LEARNER_USER).post('/library/reservations', {
        intent_id: intent(),
        target_kind: 'COPY',
        target_id: copy.id,
        expires_at: '2026-05-06T08:00:00.000Z',
      }),
      201,
    );
    ok(
      await as(LEARNER_USER).delete(
        `/library/reservations/${hold.id}?intent_id=${intent()}`,
      ),
      200,
    );
    refused(
      await as(LIBRARIAN).post(
        '/library/loans',
        lendBody(copy.id, LEARNERS[0], { reservation_id: hold.id }),
      ),
      410,
      'LIBRARY.RESERVATION.STALE',
    );
    const licence = ok(
      await as(LIBRARIAN).post('/library/licences', {
        intent_id: intent(),
        title_id: title.id,
        entitlement_ref: 'pub-1',
        concurrency_limit: 1,
        expires_at: '2026-12-31T00:00:00.000Z',
      }),
      201,
    );
    const seat = ok(
      await as(LEARNER_USER).post('/library/reservations', {
        intent_id: intent(),
        target_kind: 'LICENCE',
        target_id: licence.id,
        expires_at: '2026-05-06T08:00:00.000Z',
      }),
      201,
    );
    refused(
      await as(LIBRARIAN).post(
        '/library/loans',
        lendBody(copy.id, LEARNERS[0], { reservation_id: seat.id }),
      ),
      422,
      'LIBRARY.LOAN.LICENCE_MISMATCH',
    );
    expect(
      rowsOf('library_loans').filter((l) => l.copy_id === copy.id),
    ).toHaveLength(0);
  });

  it('BP-LIBRARY-LOSS-AC-001 a due-date expiry or unrecorded return cannot automatically establish', async () => {
    const title = await makeTitle();
    const copy = await makeCopy(title.id, 'C-001');
    const loan = await lend(copy.id, LEARNERS[0], { due_on: '2026-05-11' });
    // Two months past the due date, every expiry job run: no loss, fine or block appears.
    jest.setSystemTime(new Date('2026-07-04T08:00:00.000Z'));
    await app.get(LibraryService).expireReservations();
    expect(rowsOf('library_losses')).toHaveLength(0);
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(copyRow(copy.id).custody_state).toBe('ON_LOAN');
    expect(ledger.postObligation).not.toHaveBeenCalled();
    ok(
      await as(LIBRARIAN).post(`/library/loans/${loan.id}/return`, {
        intent_id: intent(),
      }),
      201,
    );

    // A person records a loss; the recorder never reviews their own record.
    const copy2 = await makeCopy(title.id, 'C-002');
    const loan2 = await lend(copy2.id, LEARNERS[1], { due_on: '2026-07-11' });
    const lossBody = {
      intent_id: intent(),
      copy_id: copy2.id,
      loan_id: loan2.id,
      kind: 'LOST',
      notes: 'Reported lost',
    };
    const loss = ok(await as(DUAL).post('/library/losses', lossBody), 201);
    const review = (user: string, body: object) =>
      as(user).post(`/library/losses/${loss.id}/review`, {
        intent_id: intent(),
        expected_version: 1,
        notes: 'reviewed',
        ...body,
      });
    refused(
      await review(DUAL, { decision: 'CONFIRM' }),
      403,
      'LIBRARY.LOSS.REVIEWER_CONFLICT',
    );
    refused(await review(LIBRARIAN, { decision: 'CONFIRM' }), 403);
    // A distinct reviewer corrects it; both versions and the earlier evidence remain.
    const corrected = ok(
      await review(HEAD, { decision: 'CORRECT', corrected_kind: 'DAMAGED' }),
      201,
    );
    expect(corrected.versions.map((v: any) => [v.version, v.kind])).toEqual([
      [1, 'LOST'],
      [2, 'DAMAGED'],
    ]);
    expect(rowsOf('library_loss_versions')).toHaveLength(2);
    expect(rowsOf('library_loss_versions')[0]).toMatchObject({
      version: 1,
      kind: 'LOST',
      custody_evidence: { copy_state: 'ON_LOAN', loan_open: true },
    });
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    // A replayed loss report returns the first record rather than a second one.
    expect(ok(await as(DUAL).post('/library/losses', lossBody), 201).id).toBe(
      loss.id,
    );
    expect(rowsOf('library_losses')).toHaveLength(1);
  });

  it('BP-LIBRARY-RESERVE-AC-001 two offline devices cannot both acquire the last reservation on sync', async () => {
    const title = await makeTitle();
    for (let round = 0; round < 20; round += 1) {
      const copy = await makeCopy(title.id, `R-${round}`);
      FAKE_HOOKS.yieldOps = true;
      const claim = (user: string) =>
        as(user).post('/library/reservations', {
          intent_id: intent(),
          target_kind: 'COPY',
          target_id: copy.id,
          expires_at: '2026-05-06T08:00:00.000Z',
          expected_version: 1,
        });
      const responses = await Promise.all([
        claim(LEARNER_USER),
        claim(TEACHER_USER),
      ]);
      FAKE_HOOKS.yieldOps = false;
      expect(responses.filter((r) => r.status === 201)).toHaveLength(1);
      expect(responses.filter((r) => r.status === 409)).toHaveLength(1);
      expect(copyRow(copy.id).custody_state).toBe('RESERVED');
      expect(moves(copy.id, 'CONFLICTED')).toHaveLength(1);
    }
    expect(rowsOf('library_loans')).toHaveLength(0);

    // Cancel replayed twice releases the copy once; the second answer is the same reservation.
    const copy = await makeCopy(title.id, 'R-X');
    const hold = ok(
      await as(LEARNER_USER).post('/library/reservations', {
        intent_id: intent(),
        target_kind: 'COPY',
        target_id: copy.id,
        expires_at: '2026-05-04T09:00:00.000Z',
      }),
      201,
    );
    const cancel = () =>
      as(LEARNER_USER).delete(
        `/library/reservations/${hold.id}?intent_id=${intent()}`,
      );
    expect(ok(await cancel(), 200)).toMatchObject({
      id: hold.id,
      status: 'cancelled',
    });
    expect(ok(await cancel(), 200)).toMatchObject({
      id: hold.id,
      status: 'cancelled',
    });
    expect(moves(copy.id).filter((m) => m.event === 'RELEASE')).toHaveLength(1);
    // Expiry replayed (a job that runs twice) also releases once.
    const held = ok(
      await as(LEARNER_USER).post('/library/reservations', {
        intent_id: intent(),
        target_kind: 'COPY',
        target_id: copy.id,
        expires_at: '2026-05-04T09:00:00.000Z',
      }),
      201,
    );
    jest.setSystemTime(new Date('2026-05-04T10:00:00.000Z'));
    const library = app.get(LibraryService);
    expect(await library.expireReservations()).toBe(1);
    expect(await library.expireReservations()).toBe(0);
    expect(
      rowsOf('library_reservations').find((r) => r.id === held.id),
    ).toMatchObject({ status: 'expired' });
    expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
    expect(moves(copy.id).filter((m) => m.event === 'RELEASE')).toHaveLength(2);
  });

  it('BP-LIBRARY-RETURN-AC-001 an outstanding fine cannot block recording a physical return', async () => {
    const title = await makeTitle();
    const copy = await makeCopy(title.id, 'C-001');
    const loan = await lend(copy.id);
    const fine = ok(
      await as(LIBRARIAN).post('/library/fines', {
        intent_id: intent(),
        source_kind: 'LOAN',
        source_id: loan.id,
        amount_minor: 9000,
        currency: 'KES',
        policy_version: '2026-T1',
      }),
      201,
    );
    expect(fine).toMatchObject({ state: 'ASSESSED', amount: '90.00' });
    db.tables.library_fine_obligations.calls.length = 0;

    const returned = ok(
      await as(LIBRARIAN).post(`/library/loans/${loan.id}/return`, {
        intent_id: intent(),
        condition: 'fair',
        condition_disputed: true,
        condition_note: 'cover torn',
      }),
      201,
    );
    expect(returned).toMatchObject({
      returned_at: expect.any(String),
      condition_disputed: true,
      return_condition: 'fair',
      duplicate: false,
    });
    // No fine or debt state was read or written, and the fine stays exactly as assessed.
    expect(db.tables.library_fine_obligations.calls).toEqual([]);
    expect(rowsOf('library_fine_obligations')[0]).toMatchObject({
      state: 'ASSESSED',
      amount_minor: 9000,
    });
    expect((await shelf())[0].availability).toMatchObject({
      available: 1,
      on_loan: 0,
    });
    // A double scan answers with the first result and releases availability once.
    expect(
      ok(
        await as(LIBRARIAN).post(`/library/loans/${loan.id}/return`, {
          intent_id: intent(),
        }),
        201,
      ),
    ).toMatchObject({ id: loan.id, duplicate: true, condition_disputed: true });
    expect(moves(copy.id).filter((m) => m.event === 'RETURN')).toHaveLength(1);
    // The returned loan stays in history, and the same copy can be lent again.
    expect(rowsOf('library_loans')).toHaveLength(1);
    await lend(copy.id, LEARNERS[1]);
    expect(rowsOf('library_loans')).toHaveLength(2);
  });
});

describe('Library acceptance gates', () => {
  const libraryDir = join(__dirname, '..', 'library');
  const sources = readdirSync(libraryDir)
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.spec.ts'))
    .map((name) => ({
      name,
      text: readFileSync(join(libraryDir, name), 'utf8'),
    }));
  const code = (text: string) =>
    text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  it('keeps every legacy fine and stock-counter route out of the success path', () => {
    const handlers = (controller: { prototype: object }) =>
      Object.getOwnPropertyNames(controller.prototype);
    expect(handlers(LibraryFinesController)).not.toEqual(
      expect.arrayContaining(['payFine']),
    );
    expect(handlers(LibraryFinesController)).not.toEqual(
      expect.arrayContaining(['waiveFine']),
    );
    expect(handlers(LibraryCirculationController)).not.toEqual(
      expect.arrayContaining(['createReservation']),
    );
    // The unconditional daily fine constant and any fine formula are gone from the module.
    for (const { name, text } of sources) {
      expect(code(text)).not.toMatch(/DAILY_OVERDUE_FINE/);
      expect(code(text)).not.toMatch(/\*\s*50\b/);
      expect(code(text)).not.toMatch(/library_fines\.create/);
      expect(code(text)).not.toMatch(/data:\s*\{[^}]*fine_amount/);
      expect([name, code(text).includes('markLibraryFinePaid')]).toEqual([
        name,
        false,
      ]);
    }
  });

  it('writes no stored availability counter outside the legacy dual-read paths', () => {
    const newCode = [
      'library.helper.ts',
      'library-reservation-cancel.helper.ts',
      'library-fine-transitions.helper.ts',
    ];
    for (const { name, text } of sources.filter((s) =>
      newCode.includes(s.name),
    )) {
      expect([name, /available_copies|total_copies/.test(code(text))]).toEqual([
        name,
        false,
      ]);
    }
    // The return helper mentions the counter only inside the legacy borrowing return.
    const returns = code(
      sources.find((s) => s.name === 'library-return.helper.ts')!.text,
    );
    const [bpaPart] = returns.split('export async function returnLibraryBook');
    expect(/available_copies|library_fine/.test(bpaPart)).toBe(false);
  });

  it('is unreachable until a release profile names each operation', async () => {
    for (const operation of LIBRARY_OPERATIONS) {
      expect(isLibraryOperationAdmitted(undefined, operation.id)).toBe(false);
      expect(
        isLibraryOperationAdmitted({ admitted_operations: [] }, operation.id),
      ).toBe(false);
    }
    // The global ReleaseAdmissionGuard refuses a library handler in a deployed runtime.
    const guard = new ReleaseAdmissionGuard(new Reflector());
    const context = {
      getHandler: () => LibraryCirculationController.prototype.commitLoan,
      getClass: () => LibraryCirculationController,
    } as unknown as ExecutionContext;
    const saved = { ...process.env };
    process.env.VERCEL = '1';
    try {
      expect(() => guard.canActivate(context)).toThrow(
        ServiceUnavailableException,
      );
    } finally {
      process.env = saved;
    }
  });

  it('logs outcomes with opaque tenant and school ids only', async () => {
    const lines: string[] = [];
    jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation((message: unknown) => {
        lines.push(String(message));
      });
    jest.useFakeTimers(CLOCK as any);
    const db = seedDatabase();
    const moduleRef = await Test.createTestingModule({
      providers: [
        LibraryService,
        LibraryBooksService,
        LibraryCirculationService,
        LibraryBorrowingsService,
        { provide: PrismaService, useValue: db.prisma },
      ],
    }).compile();
    const library = moduleRef.get(LibraryService);
    const librarian = { tenantId: TENANT, userId: LIBRARIAN };
    const title = await library.createTitle(librarian, {
      intent_id: 'e0000000-0000-4000-8000-0000000000f1',
      title: 'Secret reading history',
      category: 'fiction',
    } as any);
    const copy = await library.registerCopy(librarian, {
      intent_id: 'e0000000-0000-4000-8000-0000000000f2',
      title_id: title.id,
      copy_identifier: 'C-1',
    } as any);
    await library.commitLoan(librarian, {
      intent_id: 'e0000000-0000-4000-8000-0000000000f3',
      copy_id: copy.id,
      borrower_type: 'student',
      borrower_id: LEARNERS[0],
      due_on: '2026-05-18',
    } as any);
    jest.useRealTimers();
    const operational = lines.filter((line) => line.startsWith('{'));
    expect(operational.length).toBeGreaterThanOrEqual(3);
    for (const line of operational) {
      expect(line).not.toContain(LIBRARIAN);
      expect(line).not.toContain(LEARNERS[0]);
      expect(line).not.toContain('Secret reading history');
      expect(JSON.parse(line)).toMatchObject({
        event: 'library.operation',
        tenant: TENANT,
        school: S1,
      });
    }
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
