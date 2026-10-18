import { randomUUID } from 'crypto';
import { readFileSync } from 'fs';
import { join } from 'path';
import { Prisma } from '@prisma/client';

/**
 * In-memory stand-in for the BPA-LIBRARY tables, shared by the D4 joined-journey,
 * the fine-transition and the D5 acceptance suites (it used to be copied, byte
 * for byte, into each of them).
 *
 * It models what the database guarantees and the services rely on: atomic
 * single-statement updateMany (compare-and-set), the unique and partial-unique
 * indexes of the migration, and all-or-nothing transactions (an undo log per
 * transaction, so concurrent transactions that interleave at an await never undo
 * each other's writes).
 *
 * Row locks are modelled too (an UPDATE and `SELECT ... FOR UPDATE` lock the row
 * until the transaction ends, a waiter blocks, and a wait that would close a cycle
 * is a deadlock - SQLSTATE 40P01 - raised on the waiter), because the order in which
 * a unit of work takes its locks is a correctness property: a cancel and a loan that
 * take the same two rows in opposite orders deadlock on the real database, and a
 * fake with no lock waits cannot show it. `stats.deadlocks` counts them.
 *
 * It ALSO models what Prisma itself refuses, because a fake that is more
 * permissive than the client hides real failures: a `null` filter on a REQUIRED
 * scalar column is a PrismaClientValidationError (the real client answers
 * `{ organization_id: null }` on a NOT NULL column with a validation error, which
 * the global filter turns into a misleading HTTP 400), and a `create` that omits
 * a required column without a default, or sets one to null, is refused. The
 * required/optional shape of every table is READ FROM prisma/schema.prisma, so
 * the fake cannot drift from the models it stands in for.
 */
/** The shape callers (the specs) read results and rows in. */
export type FakeRow = Record<string, any>;
/** What this file handles internally: nothing is assumed about a cell until it is narrowed. */
type Row = Record<string, unknown>;
const asRows = (value: unknown): Row[] =>
  ([] as Row[]).concat(value as Row | Row[]);

// ---------------------------------------------------------------------------
// The shape Prisma enforces, read from the schema.
// ---------------------------------------------------------------------------
const SCALARS = new Set([
  'String',
  'Int',
  'Boolean',
  'DateTime',
  'Json',
  'Decimal',
  'BigInt',
  'Float',
  'Bytes',
]);

interface ModelShape {
  /** Non-null scalar columns: a `null` filter or value is rejected. */
  required: ReadonlySet<string>;
  /** Required columns with no default: a create must supply them. */
  mustSupply: ReadonlySet<string>;
}

let shapes: Map<string, ModelShape> | undefined;

export function prismaModelShape(model: string): ModelShape | undefined {
  if (!shapes) {
    const text = readFileSync(
      join(__dirname, '..', '..', 'prisma', 'schema.prisma'),
      'utf8',
    );
    shapes = new Map();
    for (const block of text.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)) {
      const required = new Set<string>();
      const mustSupply = new Set<string>();
      for (const line of block[2].split('\n')) {
        const field = /^\s{2}(\w+)\s+(\w+)(\[\]|\?)?(\s.*)?$/.exec(line);
        if (!field) continue;
        const [, name, type, modifier, rest = ''] = field;
        if (!SCALARS.has(type) || modifier) continue; // relation, list or optional
        required.add(name);
        if (!/@default\(|@updatedAt/.test(rest)) mustSupply.add(name);
      }
      shapes.set(block[1], { required, mustSupply });
    }
  }
  return shapes.get(model);
}

function validationError(message: string) {
  return new Prisma.PrismaClientValidationError(message, {
    clientVersion: 'test',
  });
}

const isNullFilter = (cond: unknown): boolean =>
  cond === null ||
  (typeof cond === 'object' &&
    cond !== null &&
    !(cond instanceof Date) &&
    ((cond as Row).equals === null || (cond as Row).not === null));

/** Reject what Prisma rejects: a null filter on a required scalar, at any depth. */
function assertWhereAcceptedByPrisma(
  model: string,
  where: Row | undefined,
): void {
  if (!where) return;
  const shape = prismaModelShape(model);
  for (const [key, cond] of Object.entries(where)) {
    if (key === 'AND' || key === 'OR' || key === 'NOT') {
      for (const part of asRows(cond)) {
        assertWhereAcceptedByPrisma(model, part);
      }
    } else if (shape?.required.has(key) && isNullFilter(cond)) {
      throw validationError(
        `Argument \`${key}\` must not be null (${model}.${key} is a required column).`,
      );
    }
  }
}

function assertDataAcceptedByPrisma(
  model: string,
  data: Row,
  creating: boolean,
): void {
  const shape = prismaModelShape(model);
  if (!shape) return;
  for (const [key, value] of Object.entries(data)) {
    if (value === null && shape.required.has(key)) {
      throw validationError(
        `Argument \`${key}\` must not be null (${model}.${key} is a required column).`,
      );
    }
  }
  if (creating) {
    for (const key of shape.mustSupply) {
      if (data[key] === undefined) {
        throw validationError(`Argument \`${key}\` is missing.`);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Row locks with deadlock detection.
// ---------------------------------------------------------------------------
class FakeTxn {
  readonly held = new Set<object>();
  waitingOn: FakeTxn | null = null;
}
const lockOwner = new WeakMap<object, FakeTxn>();
const lockWaiters = new WeakMap<object, Array<() => void>>();

export const FAKE_STATS = { deadlocks: 0 };

/** What PrismaPg reports for SQLSTATE 40P01 (the shape pg-error.util understands). */
function deadlockError() {
  FAKE_STATS.deadlocks += 1;
  return new Prisma.PrismaClientKnownRequestError(
    'Raw query failed. Code: `40P01`. Message: `deadlock detected`',
    {
      code: 'P2010',
      clientVersion: 'test',
      meta: {
        driverAdapterError: {
          cause: {
            originalCode: '40P01',
            originalMessage: 'deadlock detected',
          },
        },
      },
    },
  );
}

async function lockRow(txn: FakeTxn | undefined, row: object): Promise<void> {
  if (!txn) return; // autocommit: the statement holds nothing afterwards
  for (;;) {
    const owner = lockOwner.get(row);
    if (!owner || owner === txn) {
      lockOwner.set(row, txn);
      txn.held.add(row);
      return;
    }
    // Waiting for `owner` closes a cycle if `owner` (transitively) waits for us.
    for (let at: FakeTxn | null = owner; at; at = at.waitingOn) {
      if (at === txn) throw deadlockError();
    }
    txn.waitingOn = owner;
    await new Promise<void>((resolve) => {
      const waiting = lockWaiters.get(row) ?? [];
      waiting.push(resolve);
      lockWaiters.set(row, waiting);
    });
    txn.waitingOn = null;
  }
}

function releaseLocks(txn: FakeTxn): void {
  for (const row of txn.held) {
    lockOwner.delete(row);
    for (const wake of lockWaiters.get(row)?.splice(0) ?? []) wake();
  }
  txn.held.clear();
}

// ---------------------------------------------------------------------------
// Row matching (the Prisma where operators the services use).
// ---------------------------------------------------------------------------
function fakeMatch(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') return asRows(cond).every((c) => fakeMatch(row, c));
    if (key === 'OR') return asRows(cond).some((c) => fakeMatch(row, c));
    if (key === 'NOT') return !asRows(cond).some((c) => fakeMatch(row, c));
    return fakeField(row[key], cond);
  });
}

/** Ordered comparison as the database does it (numbers, strings, dates). */
type Ordered = number;

function fakeField(value: unknown, cond: unknown): boolean {
  // Prisma's JSON filter: `{ path: [...keys], equals }` compares one nested value.
  if (typeof cond === 'object' && cond !== null && 'path' in cond) {
    const { path, ...rest } = cond as { path: string[] } & Row;
    const nested = path.reduce<unknown>(
      (at, key) =>
        typeof at === 'object' && at !== null ? (at as Row)[key] : undefined,
      value,
    );
    return fakeField(nested, rest);
  }
  if (cond === null) return value === null || value === undefined;
  if (cond instanceof Date) return value instanceof Date && +value === +cond;
  if (typeof cond !== 'object') return value === cond;
  return Object.entries(cond).every(([op, arg]) => {
    if (op === 'in') return (arg as unknown[]).includes(value);
    if (op === 'not')
      return arg === null ? value != null : !fakeField(value, arg);
    if (op === 'gt') return (value as Ordered) > (arg as Ordered);
    if (op === 'gte') return (value as Ordered) >= (arg as Ordered);
    if (op === 'lt') return (value as Ordered) < (arg as Ordered);
    if (op === 'lte') return (value as Ordered) <= (arg as Ordered);
    if (op === 'equals') return value === arg;
    if (op === 'mode') return true;
    if (op === 'contains')
      return String((value as string | null | undefined) ?? '')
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

/**
 * Tests may force a macrotask yield before every operation so that concurrent
 * requests genuinely interleave between their read and their compare-and-set.
 */
export const FAKE_HOOKS = { yieldOps: false, seed: 1 };
function fakeJitter(): boolean {
  FAKE_HOOKS.seed = (FAKE_HOOKS.seed * 1103515245 + 12345) % 2147483648;
  return FAKE_HOOKS.seed % 3 !== 0;
}

export interface Args {
  where?: Row;
  select?: Row;
  orderBy?: unknown;
  take?: number;
  skip?: number;
  cursor?: { id: unknown };
}

export type Group = Row & { _count: { _all: number } };

class FakeTable {
  rows: FakeRow[] = [];
  calls: string[] = [];
  constructor(
    /** The Prisma model this table stands in for (its shape is read from the schema). */
    private readonly model: string,
    private readonly defaults: () => Row,
    private readonly uniques: Array<
      [string, string[], ((r: Row) => boolean)?]
    > = [],
  ) {}

  private checkUnique(row: Row, ignore?: Row) {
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

  api = (undo: Array<() => void>, txn?: FakeTxn) => {
    const model = this.model;
    const pick = (row: Row, select?: Row): Row =>
      select
        ? Object.fromEntries(
            Object.keys(select)
              .filter((k) => select[k])
              .map((k) => [k, row[k]]),
          )
        : { ...row };
    const order = (rows: Row[], orderBy: unknown): Row[] => {
      const specs = asRows(orderBy ?? []);
      return [...rows].sort((a, b) => {
        for (const spec of specs) {
          const [[k, dir]] = Object.entries(spec) as [[string, string]];
          if ((a[k] as Ordered) < (b[k] as Ordered))
            return dir === 'desc' ? 1 : -1;
          if ((a[k] as Ordered) > (b[k] as Ordered))
            return dir === 'desc' ? -1 : 1;
        }
        return 0;
      });
    };
    const apply = (row: Row, data: Row) => {
      // Compute the next row first so a violated unique index leaves the row untouched.
      const next = { ...row };
      for (const [k, v] of Object.entries(data)) {
        if (v === undefined) continue;
        next[k] =
          v && typeof v === 'object' && 'increment' in v
            ? (row[k] as number) + (v.increment as number)
            : v;
      }
      this.checkUnique(next, row);
      const before = { ...row };
      Object.assign(row, next);
      undo.push(() => Object.assign(row, before));
    };
    const matching = (where: Row | undefined): Row[] => {
      assertWhereAcceptedByPrisma(model, where);
      return this.rows.filter((r) => fakeMatch(r, where));
    };
    const api = {
      create: ({ data }: { data: Row }): Row => {
        assertDataAcceptedByPrisma(model, data, true);
        const row: Row = {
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
      findFirst: ({ where, select, orderBy }: Args = {}): Row | null => {
        const hit = order(matching(where), orderBy)[0];
        return hit ? pick(hit, select) : null;
      },
      findUnique: ({ where, select }: Args): Row | null => {
        const hit = matching(where)[0];
        return hit ? pick(hit, select) : null;
      },
      findMany: ({
        where,
        select,
        orderBy,
        take,
        cursor,
        skip,
      }: Args = {}): Row[] => {
        let rows = order(matching(where), orderBy);
        if (cursor)
          rows = rows.slice(
            rows.findIndex((r) => r.id === cursor.id) + (skip ?? 0),
          );
        return rows.slice(0, take ?? rows.length).map((r) => pick(r, select));
      },
      updateMany: async ({
        where,
        data,
      }: {
        where?: Row;
        data: Row;
      }): Promise<{ count: number }> => {
        assertWhereAcceptedByPrisma(model, where);
        assertDataAcceptedByPrisma(model, data, false);
        // UPDATE locks each candidate row (waiting for its holder), then re-checks
        // the predicate against the row as the holder left it.
        let count = 0;
        for (const row of this.rows.filter((r) => fakeMatch(r, where))) {
          await lockRow(txn, row);
          if (!fakeMatch(row, where)) continue;
          apply(row, data);
          count += 1;
        }
        return { count };
      },
      count: ({ where }: Args = {}): number => matching(where).length,
      aggregate: ({
        where,
        _sum,
      }: {
        where?: Row;
        _sum: Row;
      }): { _sum: Row } => {
        const hits = matching(where);
        return {
          _sum: Object.fromEntries(
            Object.keys(_sum).map((k) => [
              k,
              hits.length
                ? hits.reduce((total, r) => total + (r[k] as number), 0)
                : null,
            ]),
          ),
        };
      },
      groupBy: ({ by, where }: { by: string[]; where?: Row }): Group[] => {
        const groups = new Map<string, Group>();
        for (const r of matching(where)) {
          const key = by.map((k) => String(r[k])).join('|');
          const g: Group = groups.get(key) ?? {
            ...Object.fromEntries(by.map((k) => [k, r[k]])),
            _count: { _all: 0 },
          };
          g._count._all += 1;
          groups.set(key, g);
        }
        return [...groups.values()];
      },
    };
    // Every operation is asynchronous to its caller, may yield to other
    // transactions first, and is recorded in `calls`.
    const wrap =
      <A extends unknown[], R>(name: string, fn: (...args: A) => R) =>
      async (...args: A): Promise<Awaited<R>> => {
        if (FAKE_HOOKS.yieldOps && fakeJitter())
          await new Promise((resolve) => setImmediate(resolve));
        this.calls.push(name);
        return await fn(...args);
      };
    return {
      create: wrap('create', api.create),
      findFirst: wrap('findFirst', api.findFirst),
      findUnique: wrap('findUnique', api.findUnique),
      findMany: wrap('findMany', api.findMany),
      updateMany: wrap('updateMany', api.updateMany),
      count: wrap('count', api.count),
      aggregate: wrap('aggregate', api.aggregate),
      groupBy: wrap('groupBy', api.groupBy),
    };
  };
}

const NOW = () => new Date();
export function createFakeLibraryDb(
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
    library_titles: new FakeTable('library_titles', () => ({
      id: undefined,
      language: 'en',
      version: 1,
      ...stamp(),
    })),
    library_copies: new FakeTable(
      'library_copies',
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
    library_licences: new FakeTable('library_licences', () => ({
      id: undefined,
      version: 1,
      ...stamp(),
    })),
    library_custody_transitions: new FakeTable(
      'library_custody_transitions',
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
      'library_reservations',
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
      'library_loans',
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
    library_losses: new FakeTable('library_losses', () => ({
      id: undefined,
      latest_version: 1,
      state: 'RECORDED',
      ...stamp(),
    })),
    library_loss_versions: new FakeTable(
      'library_loss_versions',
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
      'library_fine_policy_versions',
      () => ({ id: undefined, created_at: NOW() }),
      [['policy_key', ['tenant_id', 'organization_id', 'policy_version']]],
    ),
    library_fine_obligations: new FakeTable(
      'library_fine_obligations',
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
      'library_fine_appeals',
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
      'library_intents',
      () => ({
        outcome: 'PENDING',
        result_ref: null,
        reason: null,
        ...stamp(),
      }),
      [['library_intents_pkey', ['tenant_id', 'intent_id']]],
    ),
    audit_logs: new FakeTable('audit_logs', () => ({
      id: undefined,
      created_at: NOW(),
    })),
    tenants: new FakeTable('tenants', () => ({})),
    organizations: new FakeTable('organizations', () => ({})),
    students: new FakeTable('students', () => ({ deleted_at: null })),
    staff: new FakeTable('staff', () => ({ deleted_at: null })),
    user_roles: new FakeTable('user_roles', () => ({})),
    schools: new FakeTable('schools', () => ({})),
  };
  for (const [name, rows] of Object.entries(seed))
    T[name as keyof typeof T].rows.push(...rows);

  const client = (undo: Array<() => void>, txn?: FakeTxn) => {
    const c: FakeRow = {};
    for (const name of Object.keys(T))
      c[name] = T[name as keyof typeof T].api(undo, txn);
    // Raw SQL is only used to lock one row (`SELECT id FROM public.<table> WHERE id
    // = $1 AND tenant_id = $2 [AND organization_id = $3] FOR UPDATE`): lock it for
    // the rest of the transaction and report it when it exists (a borrower must
    // also be live).
    c.$queryRaw = async (sql: {
      values?: unknown[];
      strings: readonly string[];
    }) => {
      const [id, tenant, org] = sql.values ?? [];
      const text = sql.strings.join('?');
      // The fake enforces the school-scoped intent keys (the applied schema).
      if (/pg_constraint/.test(text)) return [{ ok: 1 }];
      const table = /public\.staff/.test(text)
        ? T.staff
        : /public\.students/.test(text)
          ? T.students
          : /public\.library_reservations/.test(text)
            ? T.library_reservations
            : /public\.library_loans/.test(text)
              ? T.library_loans
              : /public\.library_losses/.test(text)
                ? T.library_losses
                : /public\.library_fine_appeals/.test(text)
                  ? T.library_fine_appeals
                  : null;
      if (!table) return [];
      const row = table.rows.find(
        (r) =>
          r.id === id &&
          r.tenant_id === tenant &&
          (org === undefined || r.organization_id === org) &&
          (!/state = 'OPEN'/.test(text) || r.state === 'OPEN') &&
          r.deleted_at == null,
      );
      if (!row) return [];
      await lockRow(txn, row);
      return [{ id }];
    };
    return c;
  };

  const prisma: FakeRow = client([]);
  prisma.$transaction = async <T>(fn: (tx: FakeRow) => Promise<T>) => {
    const undo: Array<() => void> = [];
    const txn = new FakeTxn();
    try {
      return await fn(client(undo, txn));
    } catch (error) {
      undo.reverse().forEach((revert) => revert());
      throw error;
    } finally {
      releaseLocks(txn);
    }
  };
  return { prisma, tables: T };
}
