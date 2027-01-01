import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
/**
 * In-memory Prisma double for the tertiary offering specs. Tables are plain
 * row arrays keyed by model name. `$transaction` snapshots every table and
 * restores it when the callback throws, so a refusal is checked for zero writes.
 */
export type Row = Record<string, unknown>;
export type Tables = Record<string, Row[]>;

type Cond = {
  is?: Row;
  has?: string;
  isEmpty?: boolean;
  in?: unknown[];
  not?: unknown;
  lte?: unknown;
  gte?: unknown;
  lt?: unknown;
  gt?: unknown;
};

function cmp(a: unknown, b: unknown): number {
  const x = a instanceof Date ? a.getTime() : (a as number | string);
  const y = b instanceof Date ? b.getTime() : (b as number | string);
  return x < y ? -1 : x > y ? 1 : 0;
}

/** The raw reads of a duty check: this session's factor, and database time. */
function rawRows(query?: { sql?: string }): unknown[] {
  const sql = query?.sql ?? '';
  if (sql.includes('has_verified_factor'))
    return [
      {
        factor_id: 'factor-1',
        elevated_at: new Date(),
        principal_epoch: 0,
        has_verified_factor: true,
      },
    ];
  return sql.includes('clock_timestamp()') ? [{ now: new Date() }] : [];
}

export function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Row[]).some((c) => matches(row, c));
    if (key === 'AND') return (cond as Row[]).every((c) => matches(row, c));
    if (key === 'NOT') return !matches(row, cond as Row);
    const value = row[key];
    if (cond === null) return value == null;
    if (cond instanceof Date) return value instanceof Date && +value === +cond;
    if (cond && typeof cond === 'object') {
      const c = cond as Cond;
      if (c.is) return !!value && matches(value as Row, c.is);
      if (c.has) return Array.isArray(value) && value.includes(c.has);
      if (c.isEmpty !== undefined)
        return Array.isArray(value) && (value.length === 0) === c.isEmpty;
      if (c.in) return c.in.includes(value);
      if (c.not !== undefined) return value !== c.not;
      if (c.lte !== undefined) return value != null && cmp(value, c.lte) <= 0;
      if (c.gte !== undefined) return value != null && cmp(value, c.gte) >= 0;
      if (c.lt !== undefined) return value != null && cmp(value, c.lt) < 0;
      if (c.gt !== undefined) return value != null && cmp(value, c.gt) > 0;
    }
    return value === cond;
  });
}

type SortField = Record<string, 'asc' | 'desc'>;
function sorted(rows: Row[], orderBy?: SortField | SortField[]): Row[] {
  if (!orderBy) return rows;
  const fields = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...rows].sort((a, b) => {
    for (const field of fields) {
      const [[key, dir]] = Object.entries(field);
      const delta = dir === 'desc' ? cmp(b[key], a[key]) : cmp(a[key], b[key]);
      if (delta) return delta;
    }
    return 0;
  });
}

export function buildTertiaryPrisma(tables: Tables, counter = { n: 0 }) {
  const model = (name: string) => ({
    findFirst: ({
      where,
      orderBy,
      include,
    }: {
      where?: Row;
      orderBy?: Record<string, 'asc' | 'desc'>;
      include?: Record<string, unknown>;
    } = {}) => {
      const hit =
        sorted(
          (tables[name] ?? []).filter((r) => matches(r, where)),
          orderBy,
        )[0] ?? null;
      if (hit && include?.tertiary_course_reservations) {
        return {
          ...hit,
          tertiary_course_reservations: (
            tables.tertiary_course_reservations ?? []
          ).filter((r) => r.aggregate_id === hit.id),
        };
      }
      return hit;
    },
    findFirstOrThrow: ({ where }: { where?: Row } = {}) => {
      const hit = (tables[name] ?? []).find((r) => matches(r, where));
      if (!hit) throw new Error(`${name}: no row found`);
      return hit;
    },
    findMany: ({
      where,
      orderBy,
      take,
      skip,
    }: {
      where?: Row;
      orderBy?: Record<string, 'asc' | 'desc'>;
      take?: number;
      skip?: number;
    } = {}) =>
      sorted(
        (tables[name] ?? []).filter((r) => matches(r, where)),
        orderBy,
      ).slice(skip ?? 0, take === undefined ? undefined : (skip ?? 0) + take),
    count: ({ where }: { where?: Row } = {}) =>
      (tables[name] ?? []).filter((r) => matches(r, where)).length,
    createMany: ({ data }: { data: Row[] }) => {
      for (const row of data) {
        counter.n += 1;
        (tables[name] ??= []).push({
          id: `${name}-${counter.n}`,
          outcome: 'reserved',
          ...row,
        });
      }
      return { count: data.length };
    },
    groupBy: ({ by, where }: { by: string[]; where?: Row }) => {
      const groups = new Map<string, { key: Row; n: number }>();
      for (const r of (tables[name] ?? []).filter((x) => matches(x, where))) {
        const id = JSON.stringify(by.map((k) => r[k]));
        const g = groups.get(id) ?? {
          key: Object.fromEntries(by.map((k) => [k, r[k]])),
          n: 0,
        };
        g.n += 1;
        groups.set(id, g);
      }
      return [...groups.values()].map((g) => ({
        ...g.key,
        _count: { _all: g.n },
      }));
    },
    create: ({ data }: { data: Row }) => {
      counter.n += 1;
      const row = {
        id: `${name}-${counter.n}`,
        created_at: new Date('2026-11-10T00:00:00Z'),
        ...data,
      };
      (tables[name] ??= []).push(row);
      return row;
    },
    updateMany: ({ where, data }: { where?: Row; data: Row }) => {
      const hits = (tables[name] ?? []).filter((r) => matches(r, where));
      for (const r of hits) Object.assign(r, data);
      return { count: hits.length };
    },
  });
  const cache = new Map<string, ReturnType<typeof model>>();
  const auditFacts = auditFactsTableFake().audit_facts;
  const tx = new Proxy<Record<string, ReturnType<typeof model>>>(
    {},
    {
      get: (_t, name: string) => {
        if (name === '$queryRaw')
          return (query?: { sql?: string }) => Promise.resolve(rawRows(query));
        if (name === '$executeRaw') return () => Promise.resolve(1);
        // The chained audit fact (feature 15 FR-003): empty head, recorded append.
        if (name === 'audit_facts') return auditFacts;
        // No tenant row: the timezone resolver falls back to UTC.
        if (name === 'tenants')
          return { findUnique: () => Promise.resolve(null) };
        if (!cache.has(name)) cache.set(name, model(name));
        return cache.get(name);
      },
    },
  );
  const isolationLevels: Array<string | undefined> = [];
  const client = {
    /** Isolation level requested by every transaction, in call order. */
    isolationLevels,
    $transaction: async (
      fn: (t: typeof tx) => Promise<unknown>,
      options?: { isolationLevel?: string },
    ) => {
      isolationLevels.push(options?.isolationLevel);
      const snapshot = structuredClone(tables);
      try {
        return await fn(tx);
      } catch (error) {
        for (const k of Object.keys(tables)) delete tables[k];
        Object.assign(tables, snapshot);
        throw error;
      }
    },
  };
  // Model delegates are also reachable on the client itself, like a real PrismaClient.
  return new Proxy(client, {
    get: (target, name: string) =>
      name in target
        ? target[name as keyof typeof target]
        : (tx as Record<string, unknown>)[name],
  }) as typeof client & typeof tx;
}
