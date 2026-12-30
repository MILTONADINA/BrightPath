import { randomUUID } from 'node:crypto';
import { selectHonouringPrisma } from '../../common/testing/prisma-select.spec-helper';

/**
 * In-memory Prisma stand-in for the conduct response-shape specs
 * (INV-CONTRACT-023). It implements only the delegate calls the conduct
 * services make, applies the schema's column defaults on create (a
 * `gen_random_uuid()` id and the `now()` instants) and, wrapped by
 * `selectHonouringPrisma`, returns exactly the selected
 * columns. Each service is then judged on the object production would send.
 */
type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** `@default(now())` columns per table (schema.prisma). */
const NOW_DEFAULTS: Record<string, string[]> = {
  conduct_appeal_decisions: ['decided_at'],
  conduct_restorations: ['recorded_at'],
  conduct_conflict_checks: ['checked_at'],
};

const comparable = (v: unknown) => (v instanceof Date ? v.getTime() : v);

function matchValue(value: unknown, cond: unknown): boolean {
  if (cond === null) return value === null || value === undefined;
  if (cond instanceof Date) return comparable(value) === cond.getTime();
  if (typeof cond !== 'object' || Array.isArray(cond)) return value === cond;
  const c = cond as Record<string, unknown>;
  // Relation filters (`some` / `none`) are not modelled: fixtures seed only
  // rows the relation predicate would admit.
  if ('some' in c || 'none' in c) return true;
  if ('in' in c && !(c.in as unknown[]).includes(value)) return false;
  const v = comparable(value) as number;
  const bound = (key: string) => comparable(c[key]) as number;
  if ('lt' in c && !(v < bound('lt'))) return false;
  if ('lte' in c && !(v <= bound('lte'))) return false;
  if ('gt' in c && !(v > bound('gt'))) return false;
  if ('gte' in c && !(v >= bound('gte'))) return false;
  return true;
}

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    if (key === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    return matchValue(row[key], cond);
  });
}

function sorted(rows: Row[], orderBy: unknown): Row[] {
  const specs = (
    Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []
  ) as Record<string, 'asc' | 'desc'>[];
  return [...rows].sort((a, b) => {
    for (const spec of specs) {
      const [field, dir] = Object.entries(spec)[0];
      const av = comparable(a[field]) as number;
      const bv = comparable(b[field]) as number;
      if (av === bv) continue;
      return (av < bv ? -1 : 1) * (dir === 'desc' ? -1 : 1);
    }
    return 0;
  });
}

interface FindArgs {
  where?: Where;
  orderBy?: unknown;
  take?: number;
  skip?: number;
}

export class ConductShapeDb {
  readonly tables: Record<string, Row[]> = {};

  rows(table: string): Row[] {
    this.tables[table] ??= [];
    return this.tables[table];
  }

  seed(table: string, row: Row): Row {
    const full = { id: randomUUID(), created_at: new Date(0), ...row };
    this.rows(table).push(full);
    return full;
  }

  /** The chained audit fact's per-tenant lock (feature 15 FR-003). */
  $executeRaw(): Promise<number> {
    return Promise.resolve(0);
  }

  $transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
    return fn(this.client());
  }

  /** The Prisma-shaped client (delegates honour `select`) to give a service. */
  client(): never {
    const delegates = new Proxy(this, {
      get: (target, prop) =>
        typeof prop === 'string' && !(prop in target)
          ? target.delegate(prop)
          : Reflect.get(target, prop),
    });
    return selectHonouringPrisma(delegates) as never;
  }

  private found(table: string, args: FindArgs = {}): Row[] {
    const hits = sorted(
      this.rows(table).filter((r) => matches(r, args.where)),
      args.orderBy,
    );
    const from = args.skip ?? 0;
    return hits.slice(from, from + (args.take ?? hits.length));
  }

  private insert(table: string, data: Row): Row {
    const now = new Date();
    const row: Row = {
      id: randomUUID(),
      created_at: now,
      ...Object.fromEntries((NOW_DEFAULTS[table] ?? []).map((c) => [c, now])),
      ...data,
    };
    this.rows(table).push(row);
    return { ...row };
  }

  private update(table: string, where: Where, data: Row) {
    const hits = this.rows(table).filter((r) => matches(r, where));
    for (const r of hits) Object.assign(r, data);
    return { count: hits.length };
  }

  private group(table: string, by: string[], where?: Where): Row[] {
    const groups = new Map<string, Row>();
    for (const row of this.found(table, { where })) {
      const key = JSON.stringify(by.map((k) => row[k]));
      const group = groups.get(key) ?? {
        ...Object.fromEntries(by.map((k) => [k, row[k]])),
        _count: { _all: 0 },
      };
      (group._count as { _all: number })._all += 1;
      groups.set(key, group);
    }
    return [...groups.values()];
  }

  private delegate(table: string) {
    return {
      findFirst: (args?: FindArgs) => {
        const [row] = this.found(table, args);
        return Promise.resolve(row ? { ...row } : null);
      },
      findMany: (args?: FindArgs) =>
        Promise.resolve(this.found(table, args).map((r) => ({ ...r }))),
      create: (args: { data: Row }) =>
        Promise.resolve(this.insert(table, args.data)),
      updateMany: (args: { where: Where; data: Row }) =>
        Promise.resolve(this.update(table, args.where, args.data)),
      groupBy: (args: { by: string[]; where?: Where }) =>
        Promise.resolve(this.group(table, args.by, args.where)),
    };
  }
}

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const ACTOR = '33333333-3333-4333-8333-333333333333';
export const STUDENT = '44444444-4444-4444-8444-444444444444';
export const INCIDENT = '55555555-5555-4555-8555-555555555555';

export const shapeUuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/**
 * A conduct world: the actor manages discipline at SCHOOL, and a live incident
 * of a SCHOOL learner exists. Specs seed whatever else their route reads.
 */
export function conductWorld(): ConductShapeDb {
  const db = new ConductShapeDb();
  db.seed('user_roles', {
    user_id: ACTOR,
    tenant_id: TENANT,
    role: 'principal',
    organization_id: SCHOOL,
  });
  db.seed('students', {
    id: STUDENT,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    deleted_at: null,
  });
  db.seed('behavior_incidents', {
    id: INCIDENT,
    tenant_id: TENANT,
    student_id: STUDENT,
    reported_by: shapeUuid(999),
    deleted_at: null,
  });
  return db;
}

/** A conduct policy in force at SCHOOL with every decision value configured. */
export function seedConductPolicy(db: ConductShapeDb): Row {
  return db.seed('conduct_policy_versions', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    jurisdiction: 'KE',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_until: null,
    appeal_window_days: 30,
    proof_standard: 'balance_of_probabilities',
    aggregate_min_cell_size: 2,
    allowed_outcome_types: ['warning'],
  });
}

/** A latest clear conflict-register check for `person` in `role` on INCIDENT. */
export function seedClearConflictCheck(
  db: ConductShapeDb,
  person: string,
  role: string,
): Row {
  return db.seed('conduct_conflict_checks', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    behavior_incident_id: INCIDENT,
    person_user_id: person,
    role,
    conflict_declared: false,
    checked_at: new Date('2026-02-01T00:00:00Z'),
  });
}
