/**
 * In-memory stand-in for the Prisma delegates used by the feature-24 academic
 * services. It supports the operators those services use (equality, null,
 * `not`, `gt`), enforces the unique keys the database enforces, and restores
 * every table when a transaction callback throws, so a spec can prove
 * all-or-nothing behaviour (FR-004) and replay (FR-003) on real state.
 */
type Row = Record<string, any>;
type Where = Record<string, any>;

const UNIQUE_KEYS: Record<
  string,
  Array<{ fields: string[]; when?: (r: Row) => boolean }>
> = {
  academic_level_structures: [
    { fields: ['tenant_id', 'organization_id', 'version'] },
    { fields: ['tenant_id', 'intent_id'] },
  ],
  academic_levels: [
    { fields: ['structure_id', 'code_normalized'] },
    { fields: ['structure_id', 'ordinal'] },
  ],
  subjects: [
    {
      fields: ['tenant_id', 'organization_id', 'code_normalized'],
      when: (r) => r.status === 'active' && r.organization_id != null,
    },
    { fields: ['tenant_id', 'intent_id'], when: (r) => r.intent_id != null },
  ],
};

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (expected === undefined) return true;
    const cell = row[key];
    if (
      expected !== null &&
      typeof expected === 'object' &&
      !(expected instanceof Date)
    ) {
      if ('not' in expected) return cell !== expected.not;
      if ('gt' in expected) return cell > expected.gt;
      throw new Error(`fake db: unsupported operator for ${key}`);
    }
    if (expected === null) return cell === null || cell === undefined;
    return cell === expected;
  });
}

function project(row: Row, select?: Record<string, unknown>): Row {
  if (!select) return { ...row };
  const out: Row = {};
  for (const key of Object.keys(select)) if (select[key]) out[key] = row[key];
  return out;
}

export function createFakeDb() {
  const tables: Record<string, Row[]> = {
    academic_level_structures: [],
    academic_levels: [],
    subjects: [],
    organizations: [],
    audit_logs: [],
  };
  let seq = 0;

  const assertUnique = (name: string, row: Row, siblings: Row[]) => {
    for (const key of UNIQUE_KEYS[name] ?? []) {
      if (key.when && !key.when(row)) continue;
      const clash = siblings.some(
        (other) =>
          (!key.when || key.when(other)) &&
          key.fields.every((field) => other[field] === row[field]),
      );
      if (clash)
        throw Object.assign(new Error(`unique ${key.fields.join(',')}`), {
          code: 'P2002',
        });
    }
  };

  const delegate = (name: string) => {
    const rows = () => tables[name];
    return {
      findFirst: async ({
        where,
        select,
        orderBy,
      }: {
        where?: Where;
        select?: Record<string, unknown>;
        orderBy?: Record<string, 'asc' | 'desc'>;
      } = {}) => {
        const [hit] = await delegate(name).findMany({
          where,
          orderBy,
          take: 1,
          select,
        });
        return hit ?? null;
      },
      findFirstOrThrow: async (
        args: { where?: Where; select?: Record<string, unknown> } = {},
      ) => {
        const hit = rows().find((row) => matches(row, args.where));
        if (!hit) throw new Error('not found');
        return project(hit, args.select);
      },
      findMany: async ({
        where,
        select,
        orderBy,
        take,
      }: {
        where?: Where;
        select?: Record<string, unknown>;
        orderBy?: Record<string, 'asc' | 'desc'>;
        take?: number;
      } = {}) => {
        let hits = rows().filter((row) => matches(row, where));
        const [field, dir] = Object.entries(orderBy ?? {})[0] ?? [];
        if (field) {
          hits = [...hits].sort((a, b) =>
            a[field] === b[field]
              ? 0
              : (a[field] < b[field] ? -1 : 1) * (dir === 'desc' ? -1 : 1),
          );
        }
        if (take !== undefined) hits = hits.slice(0, take);
        return hits.map((row) => project(row, select));
      },
      count: async ({ where }: { where?: Where } = {}) =>
        rows().filter((row) => matches(row, where)).length,
      create: async ({ data }: { data: Row }) => {
        const row: Row = {
          id: data.id ?? `${name}-${++seq}`,
          created_at: new Date(),
          ...data,
        };
        assertUnique(name, row, rows());
        rows().push(row);
        return project(row);
      },
      createMany: async ({ data }: { data: Row[] }) => {
        for (const item of data) await delegate(name).create({ data: item });
        return { count: data.length };
      },
      updateMany: async ({ where, data }: { where?: Where; data: Row }) => {
        const hits = rows().filter((row) => matches(row, where));
        for (const hit of hits) {
          const next = { ...hit, ...data };
          assertUnique(
            name,
            next,
            rows().filter((row) => row !== hit),
          );
          Object.assign(hit, data);
        }
        return { count: hits.length };
      },
    };
  };

  const prisma: Record<string, any> = {
    academic_level_structures: delegate('academic_level_structures'),
    academic_levels: delegate('academic_levels'),
    subjects: delegate('subjects'),
    organizations: delegate('organizations'),
    audit_logs: delegate('audit_logs'),
  };

  /** Runs `work` atomically: a throw restores every table to its prior state. */
  prisma.$transaction = async (work: (tx: unknown) => Promise<unknown>) => {
    const snapshot = JSON.parse(JSON.stringify(tables), (key, value) => value);
    try {
      return await work(prisma);
    } catch (error) {
      for (const name of Object.keys(tables)) {
        tables[name] = snapshot[name].map((row: Row) => ({
          ...row,
          created_at: row.created_at
            ? new Date(row.created_at)
            : row.created_at,
          effective_from: row.effective_from
            ? new Date(row.effective_from)
            : row.effective_from,
        }));
      }
      throw error;
    }
  };

  return { prisma, tables };
}
