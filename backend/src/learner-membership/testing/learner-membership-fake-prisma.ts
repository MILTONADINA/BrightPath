import { randomUUID } from 'crypto';
import type { LearnerMembershipCapability } from '../../common/capabilities/learner-membership.capabilities';
import type { LearnerMembershipCapabilityGrantPort } from '../learner-membership-capability-grants.port';

/**
 * In-memory Prisma double for feature-22 behaviour specs. It models only the
 * tables this feature may touch; touching any other model (grades, attendance,
 * invoices, payments, library loans...) throws, which is how the specs prove
 * that no score, attendance, balance or custody value is ever read and that no
 * invoice is created. `$transaction` snapshots every table and restores it when
 * the callback throws, so atomicity (effect + audit) is observable.
 */
export const FEATURE_22_TABLES = [
  'organizations',
  'profiles',
  'access_grants',
  'access_grant_events',
  'access_grant_revocations',
  // Read by the school-named approver check (feature-82 FR-017): the pairs of
  // duties one person may not hold together.
  'access_duty_conflicts',
  'progression_policy_intents',
  'progression_policy_references',
  'students',
  'student_guardians',
  'academic_cohort_versions',
  'learner_memberships',
  'progression_policy_versions',
  'progression_decisions',
  'progression_decision_corrections',
  'progression_reentries',
  'progression_batches',
  'progression_batch_items',
  'transfer_sagas',
  'transfer_stages',
  'handover_packets',
  'transfer_in_records',
  'audit_logs',
] as const;

export type FakeRow = Record<string, unknown>;
type Args = {
  where?: FakeRow;
  orderBy?: FakeRow;
  take?: number;
  data?: FakeRow | FakeRow[];
  select?: Record<string, boolean>;
};

function comparable(value: unknown): unknown {
  return value instanceof Date ? value.getTime() : value;
}

function matches(row: FakeRow, where: FakeRow | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, expected]) => {
    if (key === 'OR' && Array.isArray(expected)) {
      return expected.some((branch: FakeRow) => matches(row, branch));
    }
    if (key === 'AND' && Array.isArray(expected)) {
      return expected.every((branch: FakeRow) => matches(row, branch));
    }
    if (key === 'NOT' && expected && typeof expected === 'object') {
      return !matches(row, expected as FakeRow);
    }
    const actual = row[key];
    if (expected === undefined) return true;
    if (expected === null) return actual === null || actual === undefined;
    if (expected instanceof Date)
      return comparable(actual) === expected.getTime();
    if (typeof expected === 'object' && !Array.isArray(expected)) {
      const operators = expected as FakeRow;
      // A to-one relation filter: the related record rides on the row.
      if ('is' in operators)
        return (
          !!actual &&
          typeof actual === 'object' &&
          matches(actual as FakeRow, operators.is as FakeRow)
        );
      if ('in' in operators)
        return (operators.in as unknown[]).includes(actual);
      if ('equals' in operators)
        return JSON.stringify(actual) === JSON.stringify(operators.equals);
      if ('gt' in operators)
        return comparable(actual)! > comparable(operators.gt)!;
      if ('lt' in operators)
        return comparable(actual)! < comparable(operators.lt)!;
      if ('lte' in operators)
        return comparable(actual)! <= comparable(operators.lte)!;
      if (actual && typeof actual === 'object')
        return matches(actual as FakeRow, operators);
      return false;
    }
    return actual === expected;
  });
}

function sortRows(rows: FakeRow[], orderBy: FakeRow | undefined): FakeRow[] {
  if (!orderBy) return rows;
  const [key, direction] = Object.entries(orderBy)[0];
  return [...rows].sort((a, b) => {
    const left = comparable(a[key]) as number | string;
    const right = comparable(b[key]) as number | string;
    if (left === right) return 0;
    const order = left < right ? -1 : 1;
    return direction === 'desc' ? -order : order;
  });
}

const UNIQUE_KEYS: Record<string, string[][]> = {
  progression_policy_intents: [['tenant_id', 'organization_id', 'intent_id']],
  progression_policy_references: [
    ['code'],
    ['tenant_id', 'organization_id', 'reference_no'],
    ['tenant_id', 'organization_id', 'intent_id'],
  ],
  progression_decisions: [['tenant_id', 'intent_id']],
  progression_decision_corrections: [['tenant_id', 'intent_id']],
  progression_reentries: [['tenant_id', 'intent_id']],
  progression_batches: [['tenant_id', 'intent_id']],
  progression_batch_items: [
    ['tenant_id', 'item_intent_id'],
    ['batch_id', 'decision_id'],
  ],
  transfer_sagas: [['tenant_id', 'intent_id']],
  transfer_stages: [['tenant_id', 'intent_id']],
};

/**
 * Prisma reads an unset nullable column as `null`, never `undefined`. A row the
 * fake stored without a nullable column (for example a batch item before its
 * outcome) therefore answers `null` for every selected scalar it lacks.
 */
function selectedColumns(row: FakeRow, select: unknown): FakeRow {
  if (!select || typeof select !== 'object') return row;
  const filled: FakeRow = { ...row };
  for (const [key, wanted] of Object.entries(
    select as Record<string, unknown>,
  )) {
    if (wanted === true && filled[key] === undefined) filled[key] = null;
  }
  return filled;
}

export class UniqueViolation extends Error {
  readonly code = 'P2002';
}

export class FakeLearnerMembershipPrisma {
  readonly tenants = {
    findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
  };
  tables: Record<string, FakeRow[]> = Object.fromEntries(
    FEATURE_22_TABLES.map((t) => [t, []]),
  );
  /** Every model name the code under test touched. */
  readonly touched = new Set<string>();
  /** Every model call with its arguments, so specs can assert scope predicates (FR-001). */
  readonly queries: { table: string; op: string; args: Args }[] = [];
  /** Optional fault hook: called before each insert; throw to simulate a crash. */
  beforeCreate?: (table: string, data: FakeRow) => void;
  /**
   * The unique indexes below mirror the migration constraints (intent keys, one active
   * membership per period). Setting this false lets a spec prove the application guards.
   */
  enforceUniqueIndexes = true;

  constructor() {
    return new Proxy(this, {
      get: (target, prop, receiver) => {
        if (typeof prop !== 'string' || Reflect.has(target, prop)) {
          return Reflect.get(target, prop, receiver);
        }
        if (prop.startsWith('$') || prop === 'then') return undefined;
        target.touched.add(prop);
        if (!(FEATURE_22_TABLES as readonly string[]).includes(prop)) {
          throw new Error(`feature 22 must not touch model ${prop}`);
        }
        return target.model(prop);
      },
    });
  }

  /** Only the guardian-hold conflict read is raw; no holds exist here. */
  $queryRaw = (): Promise<unknown[]> => Promise.resolve([]);

  async $transaction<T>(work: (tx: unknown) => Promise<T>): Promise<T> {
    const snapshot = this.cloneTables();
    try {
      return await work(this);
    } catch (error) {
      this.tables = snapshot;
      throw error;
    }
  }

  $executeRaw(): Promise<number> {
    return Promise.resolve(0);
  }

  rows(table: (typeof FEATURE_22_TABLES)[number]): FakeRow[] {
    return this.tables[table];
  }

  seed(table: (typeof FEATURE_22_TABLES)[number], row: FakeRow): FakeRow {
    const stored = { id: randomUUID(), created_at: new Date(), ...row };
    this.tables[table].push(stored);
    return stored;
  }

  private cloneTables(): Record<string, FakeRow[]> {
    return Object.fromEntries(
      Object.entries(this.tables).map(([table, rows]) => [
        table,
        rows.map((row) => ({ ...row })),
      ]),
    );
  }

  private model(table: string) {
    const rows = () => this.tables[table];
    const log = (op: string, args: Args = {}) =>
      this.queries.push({ table, op, args });
    const api = this.modelApi(table, rows);
    return Object.fromEntries(
      Object.entries(api).map(([op, fn]) => [
        op,
        (args?: Args) => {
          log(op, args);
          return (fn as (a?: Args) => unknown)(args);
        },
      ]),
    ) as typeof api;
  }

  private modelApi(table: string, rows: () => FakeRow[]) {
    return {
      findFirst: (args: Args = {}) => {
        const found = sortRows(
          rows().filter((r) => matches(r, args.where)),
          args.orderBy,
        )[0];
        return Promise.resolve(
          found ? selectedColumns(found, args.select) : null,
        );
      },
      findMany: (args: Args = {}) => {
        const found = sortRows(
          rows().filter((r) => matches(r, args.where)),
          args.orderBy,
        );
        const page = args.take ? found.slice(0, args.take) : found;
        return Promise.resolve(
          page.map((row) => selectedColumns(row, args.select)),
        );
      },
      count: (args: Args = {}) =>
        Promise.resolve(rows().filter((r) => matches(r, args.where)).length),
      create: (args: Args) =>
        Promise.resolve().then(() => this.insert(table, args.data as FakeRow)),
      createMany: (args: Args) =>
        Promise.resolve().then(() => {
          const data = args.data as FakeRow[];
          data.forEach((row) => this.insert(table, row));
          return { count: data.length };
        }),
      update: (args: Args) =>
        Promise.resolve().then(() => {
          const row = rows().find((r) => matches(r, args.where));
          if (!row) throw new Error(`no ${table} row to update`);
          Object.assign(row, args.data);
          return row;
        }),
      updateMany: (args: Args) =>
        Promise.resolve().then(() => {
          const hit = rows().filter((r) => matches(r, args.where));
          hit.forEach((row) => Object.assign(row, args.data));
          return { count: hit.length };
        }),
    };
  }

  private insert(table: string, data: FakeRow): FakeRow {
    this.beforeCreate?.(table, data);
    for (const key of this.enforceUniqueIndexes
      ? (UNIQUE_KEYS[table] ?? [])
      : []) {
      if (this.tables[table].some((r) => key.every((k) => r[k] === data[k]))) {
        throw new UniqueViolation('Unique constraint failed');
      }
    }
    if (
      this.enforceUniqueIndexes &&
      table === 'learner_memberships' &&
      data.status === 'active'
    ) {
      const clash = this.tables[table].some(
        (r) =>
          r.status === 'active' &&
          r.tenant_id === data.tenant_id &&
          r.learner_id === data.learner_id &&
          r.period_id === data.period_id,
      );
      if (clash) throw new UniqueViolation('Unique constraint failed');
    }
    const row = { id: randomUUID(), created_at: new Date(), ...data };
    this.tables[table].push(row);
    return row;
  }
}

/** Grant double: answers the leaf for exactly the listed (actor, capability) pairs. */
export class FakeLearnerMembershipGrants implements LearnerMembershipCapabilityGrantPort {
  private readonly grants = new Map<string, string>();

  /** A grant exists in exactly one tenant, like a real capability grant row. */
  constructor(private readonly tenantId: string) {}

  grant(
    actorId: string,
    capability: LearnerMembershipCapability,
    organizationId: string,
  ): this {
    this.grants.set(`${actorId}:${capability}`, organizationId);
    return this;
  }

  revoke(actorId: string, capability: LearnerMembershipCapability): this {
    this.grants.delete(`${actorId}:${capability}`);
    return this;
  }

  grantedOrganizationId(
    tenantId: string,
    actorId: string,
    capability: LearnerMembershipCapability,
  ) {
    if (tenantId !== this.tenantId) return Promise.resolve(null);
    return Promise.resolve(this.grants.get(`${actorId}:${capability}`) ?? null);
  }
}
