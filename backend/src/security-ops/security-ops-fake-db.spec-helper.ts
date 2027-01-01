/**
 * In-memory Prisma stand-in for feature-33 unit specs (excluded from the build
 * by the `*.spec-helper.ts` pattern). It implements only the delegate calls the
 * security-ops services make, enforces the migration's unique keys (raising
 * P2002 like Prisma) and records every call so a spec can assert that a query
 * carried its tenant and school predicates and that no other table was touched.
 */
type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

const UNIQUE_KEYS: Record<string, string[][]> = {
  security_visitor_entries: [['id']],
  security_visitor_entry_events: [['tenant_id', 'intent_id']],
  security_round_observations: [['id']],
  security_round_assignments: [['id'], ['tenant_id', 'round_id', 'officer_id']],
  security_incidents: [['id']],
  security_incident_actors: [
    ['tenant_id', 'intent_id'],
    ['tenant_id', 'end_intent_id'],
  ],
  security_incident_evidence_versions: [
    ['tenant_id', 'incident_id', 'version'],
    ['tenant_id', 'intent_id'],
  ],
  facility_work_orders: [['id']],
  facility_work_order_events: [['tenant_id', 'intent_id']],
};

/**
 * Nullable columns (schema.prisma) that Prisma reads back as `null` when a
 * create omits them. Without this the fake returns `undefined`, which the
 * FR-005 policy (`effectiveTo === null` = open-ended actor row) never treats
 * as current, so a real open actor row would look malformed.
 */
const NULLABLE_COLUMNS: Record<string, string[]> = {
  security_incident_actors: [
    'effective_to',
    'ended_by',
    'intent_id',
    'request_digest',
    'end_intent_id',
    'end_request_digest',
  ],
};

function withNullDefaults(table: string, row: Row): Row {
  const defaults = Object.fromEntries(
    (NULLABLE_COLUMNS[table] ?? []).map((c) => [c, null]),
  );
  return { ...defaults, ...row };
}

function matchValue(value: unknown, cond: unknown): boolean {
  if (cond === null) return value === null || value === undefined;
  if (cond instanceof Date)
    return value instanceof Date && value.getTime() === cond.getTime();
  if (typeof cond === 'object' && !Array.isArray(cond)) {
    const c = cond as Record<string, unknown>;
    if ('is' in c)
      return c.is === null
        ? value == null
        : value != null &&
            typeof value === 'object' &&
            matches(value as Row, c.is as Where);
    if ('in' in c) return (c.in as unknown[]).includes(value);
    const v = value instanceof Date ? value.getTime() : (value as number);
    const n = (x: unknown) => (x instanceof Date ? x.getTime() : (x as number));
    if ('lt' in c && !(v < n(c.lt))) return false;
    if ('lte' in c && !(v <= n(c.lte))) return false;
    if ('gt' in c && !(v > n(c.gt))) return false;
    if ('gte' in c && !(v >= n(c.gte))) return false;
    return true;
  }
  return value === cond;
}

export function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    if (key === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    return matchValue(row[key], cond);
  });
}

function sortRows(rows: Row[], orderBy: unknown): Row[] {
  const specs = (
    Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []
  ) as Record<string, 'asc' | 'desc'>[];
  return [...rows].sort((a, b) => {
    for (const spec of specs) {
      const [field, dir] = Object.entries(spec)[0];
      const av =
        a[field] instanceof Date ? a[field].getTime() : (a[field] as never);
      const bv =
        b[field] instanceof Date ? b[field].getTime() : (b[field] as never);
      if (av === bv) continue;
      const cmp = av < bv ? -1 : 1;
      return dir === 'desc' ? -cmp : cmp;
    }
    return 0;
  });
}

export interface FakeCall {
  table: string;
  op: string;
  args: Record<string, unknown>;
}

export class SecurityOpsFakeDb {
  readonly $executeRaw = jest.fn().mockResolvedValue(1);
  readonly tables: Record<string, Row[]> = {};
  readonly calls: FakeCall[] = [];
  private seq = 0;
  private readonly delegates: Record<
    string,
    ReturnType<SecurityOpsFakeDb['delegate']>
  > = {};

  constructor() {
    return new Proxy(this, {
      get: (target, prop: string) => {
        if (prop in target) return (target as never)[prop];
        return (target.delegates[prop] ??= target.delegate(prop));
      },
    });
  }

  rows(table: string): Row[] {
    this.tables[table] ??= [];
    return this.tables[table];
  }

  seed(table: string, row: Row): Row {
    const full = withNullDefaults(table, {
      id: `seed-${++this.seq}`,
      created_at: new Date(0),
      ...row,
    });
    this.rows(table).push(full);
    return full;
  }

  $transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
    return fn(this);
  }

  /** Tables written by any create/update call. */
  writtenTables(): string[] {
    return [
      ...new Set(
        this.calls
          .filter((c) =>
            [
              'create',
              'updateMany',
              'update',
              'upsert',
              'delete',
              'deleteMany',
            ].includes(c.op),
          )
          .map((c) => c.table),
      ),
    ];
  }

  private delegate(table: string) {
    const log = (op: string, args: Record<string, unknown>) =>
      this.calls.push({ table, op, args });
    return {
      findFirst: (args: Record<string, unknown> = {}) => {
        log('findFirst', args);
        const found = sortRows(
          this.readRows(table).filter((r) => matches(r, args.where as Where)),
          args.orderBy,
        );
        return Promise.resolve(found[0] ? { ...found[0] } : null);
      },
      findUnique: (args: Record<string, unknown> = {}) => {
        log('findUnique', args);
        const found = this.rows(table).find((r) =>
          matches(r, args.where as Where),
        );
        return Promise.resolve(found ? { ...found } : null);
      },
      findMany: (args: Record<string, unknown> = {}) => {
        log('findMany', args);
        const found = sortRows(
          this.readRows(table).filter((r) => matches(r, args.where as Where)),
          args.orderBy,
        );
        const distinct = args.distinct as string[] | undefined;
        const unique = distinct
          ? found.filter(
              (row, index) =>
                found.findIndex((other) =>
                  distinct.every((field) => other[field] === row[field]),
                ) === index,
            )
          : found;
        return Promise.resolve(
          unique
            .slice(0, (args.take as number) ?? found.length)
            .map((r) => ({ ...r })),
        );
      },
      create: (args: { data: Row }) => {
        log('create', args);
        const row: Row = withNullDefaults(table, {
          id: `gen-${++this.seq}`,
          created_at: new Date(),
          ...args.data,
        });
        for (const key of UNIQUE_KEYS[table] ?? []) {
          if (key.some((k) => row[k] === null || row[k] === undefined))
            continue;
          if (this.rows(table).some((r) => key.every((k) => r[k] === row[k]))) {
            return Promise.reject(
              Object.assign(new Error('Unique constraint failed'), {
                code: 'P2002',
              }),
            );
          }
        }
        this.rows(table).push(row);
        return Promise.resolve({ ...row });
      },
      updateMany: (args: { where: Where; data: Row }) => {
        log('updateMany', args);
        const hits = this.rows(table).filter((r) => matches(r, args.where));
        for (const r of hits) Object.assign(r, args.data);
        return Promise.resolve({ count: hits.length });
      },
    };
  }

  private readRows(table: string): Row[] {
    return this.rows(table).map((row) => {
      if (table === 'security_round_assignments')
        return {
          ...row,
          revocation:
            this.rows('security_round_assignment_revocations').find(
              (r) => r.assignment_id === row.id,
            ) ?? null,
        };
      if (table === 'operation_evidence_links') {
        const publication = this.rows('operation_evidence_publications').find(
          (r) => r.id === row.id,
        );
        return {
          ...row,
          publication: publication
            ? {
                ...publication,
                successor:
                  this.rows('operation_evidence_publications').find(
                    (r) => r.supersedes_id === row.id,
                  ) ?? null,
              }
            : null,
        };
      }
      return row;
    });
  }
}

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
export const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

export function actorOf(
  userId: string,
  schoolId = SCHOOL_A,
  tenantId = TENANT,
) {
  return { userId, tenantId, schoolId, sessionId: `session-${userId}` };
}

/** Seed a profile so principalInSchool / resolveSecurityActor can find it. */
export function seedProfile(
  db: SecurityOpsFakeDb,
  id: string,
  schoolId = SCHOOL_A,
  tenantId = TENANT,
) {
  return db.seed('profiles', {
    id,
    tenant_id: tenantId,
    organization_id: schoolId,
  });
}
