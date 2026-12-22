import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
/**
 * In-memory Prisma double for the tertiary offering specs. Tables are plain
 * row arrays keyed by model name. `$transaction` snapshots every table and
 * restores it when the callback throws, so a refusal is checked for zero writes.
 */
export type Row = Record<string, unknown>;
export type Tables = Record<string, Row[]>;

type Cond = {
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

export function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Row[]).some((c) => matches(row, c));
    if (key === 'AND') return (cond as Row[]).every((c) => matches(row, c));
    const value = row[key];
    if (cond === null) return value == null;
    if (cond instanceof Date) return value instanceof Date && +value === +cond;
    if (cond && typeof cond === 'object') {
      const c = cond as Cond;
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

function sorted(rows: Row[], orderBy?: Record<string, 'asc' | 'desc'>): Row[] {
  if (!orderBy) return rows;
  const [[key, dir]] = Object.entries(orderBy);
  return [...rows].sort((a, b) =>
    dir === 'desc' ? cmp(b[key], a[key]) : cmp(a[key], b[key]),
  );
}

/** Readers take a policy only through the publication ledger. A fixture that
 * gives no ledger means: each of its policy rows was published through it, as
 * projectPublishedPolicy does (projection version = ledger revision). A spec
 * that needs drafts or withdrawals sets `tertiary_policy_facts` itself.
 */
const PROJECTIONS: Record<string, string> = {
  tertiary_workload_rule_versions: 'workload',
  tertiary_section_policies: 'section',
  tertiary_browse_policies: 'browse',
  tertiary_waitlist_policies: 'waitlist',
  tertiary_registration_policies: 'registration',
  tertiary_late_transition_policies: 'late_transition',
};

function publishedLedger(tables: Tables): Row[] {
  return Object.entries(PROJECTIONS).flatMap(([name, family]) =>
    (tables[name] ?? []).map((row) => ({
      id: `fact-${family}-${String(row.version)}`,
      tenant_id: row.tenant_id,
      organization_id: row.organization_id,
      family,
      programme_key: row.programme_key ?? '',
      revision: row.version,
      kind: 'published',
      effective_from: row.effective_from ?? new Date(0),
      effective_to: new Date('9999-12-31T00:00:00Z'),
    })),
  );
}

/** The same ledger for a spec that builds its own transaction double. */
export function publishedLedgerTable(tables: () => Tables) {
  return {
    findFirst: ({ where }: { where: Row }) =>
      sorted(
        publishedLedger(tables()).filter((r) => matches(r, where)),
        { revision: 'desc' },
      )[0] ?? null,
  };
}

export function buildTertiaryPrisma(tables: Tables, counter = { n: 0 }) {
  const rows = (name: string) =>
    tables[name] ??
    (name === 'tertiary_policy_facts' ? publishedLedger(tables) : []);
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
          rows(name).filter((r) => matches(r, where)),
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
        if (name === '$queryRaw') return () => Promise.resolve([]);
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
