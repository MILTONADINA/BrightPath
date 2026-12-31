/**
 * In-memory tables for the "place learners" route specs (feature 96 FR-017).
 * Unlike the older stand-ins, a thrown transaction restores every table, so a
 * test can show that a refused item leaves nothing behind. No database rules,
 * locks or concurrency are modelled here.
 */
import { randomUUID } from 'crypto';

export type Row = Record<string, unknown>;

const DEFAULTS: Record<string, Row> = {
  enrolment_memberships: { created_at: new Date('2026-01-02') },
  enrolment_prerequisite_records: {
    consumed_at: null,
    consumed_by_membership_id: null,
    authorized_at: new Date('2026-01-02'),
  },
  learner_batches: {
    committed_count: 0,
    lease_owner: null,
    lease_expires_at: null,
    completed_at: null,
    cancelled_at: null,
  },
  learner_batch_items: { enrollment_id: null, effect_id: null },
};

const plain = (value: unknown): value is Row =>
  !!value && Object.getPrototypeOf(value) === Object.prototype;
const comparable = (value: unknown) =>
  value instanceof Date ? value.getTime() : (value as number);

function test(actual: unknown, wanted: unknown): boolean {
  if (wanted === null) return actual === null || actual === undefined;
  if (wanted instanceof Date) return comparable(actual) === wanted.getTime();
  if (!plain(wanted)) return actual === wanted;
  return Object.entries(wanted).every(([op, bound]) => {
    if (op === 'in') return (bound as unknown[]).includes(actual);
    if (op === 'not') return !test(actual, bound);
    if (actual === null || actual === undefined) return false;
    if (op === 'gt') return comparable(actual) > comparable(bound);
    if (op === 'gte') return comparable(actual) >= comparable(bound);
    if (op === 'lt') return comparable(actual) < comparable(bound);
    if (op === 'lte') return comparable(actual) <= comparable(bound);
    throw new Error(`unsupported filter ${op}`);
  });
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, wanted]) => {
    if (wanted === undefined) return true;
    if (key === 'OR') return (wanted as Row[]).some((w) => matches(row, w));
    if (key === 'AND') return (wanted as Row[]).every((w) => matches(row, w));
    return test(row[key], wanted);
  });
}

function apply(row: Row, data: Row) {
  for (const [key, value] of Object.entries(data)) {
    if (plain(value) && 'increment' in value)
      row[key] = Number(row[key] ?? 0) + Number(value.increment);
    else if (plain(value) && 'decrement' in value)
      row[key] = Number(row[key] ?? 0) - Number(value.decrement);
    else if (value !== undefined) row[key] = value;
  }
}

export function placeStore(seed: Record<string, Row[]>) {
  let tables: Record<string, Row[]> = structuredClone(seed);
  const rows = (name: string) => (tables[name] ??= []);
  const insert = (name: string, data: Row) => {
    const row = { id: randomUUID(), ...DEFAULTS[name], ...data };
    rows(name).push(row);
    return row;
  };
  const find = (name: string, where?: Row) =>
    rows(name).filter((r) => matches(r, where));
  const table = (name: string) => ({
    findFirst: ({ where }: { where?: Row } = {}) => {
      const hit = find(name, where)[0];
      return Promise.resolve(hit ? { ...hit } : null);
    },
    findUnique: ({ where }: { where?: Row } = {}) =>
      Promise.resolve(find(name, where)[0] ?? null),
    findMany: ({ where, take }: { where?: Row; take?: number } = {}) =>
      Promise.resolve(
        find(name, where)
          .sort((a, b) => Number(a.item_index ?? 0) - Number(b.item_index ?? 0))
          .slice(0, take)
          .map((r) => ({ ...r })),
      ),
    count: ({ where }: { where?: Row } = {}) =>
      Promise.resolve(find(name, where).length),
    create: ({ data }: { data: Row }) =>
      Promise.resolve({ ...insert(name, data) }),
    createMany: ({ data }: { data: Row[] }) => {
      for (const row of data) insert(name, row);
      return Promise.resolve({ count: data.length });
    },
    updateMany: ({ where, data }: { where?: Row; data: Row }) => {
      const hits = find(name, where);
      for (const row of hits) apply(row, data);
      return Promise.resolve({ count: hits.length });
    },
  });
  const delegates = new Map<string, ReturnType<typeof table>>();
  const client: unknown = new Proxy(
    {
      $executeRaw: () => Promise.resolve(0),
      $queryRaw: (sql: { sql?: string }) =>
        Promise.resolve(
          sql.sql?.includes('SELECT c.capacity')
            ? [{ capacity: 100, active: 0 }]
            : [{ cohort_key: 'cohort-key' }],
        ),
      $transaction: async (work: (tx: unknown) => Promise<unknown>) => {
        const before = structuredClone(tables);
        try {
          return await work(client);
        } catch (error) {
          tables = before;
          throw error;
        }
      },
    },
    {
      get(target, name: string) {
        if (name in target) return (target as Row)[name];
        if (name === 'then') return undefined;
        if (!delegates.has(name)) delegates.set(name, table(name));
        return delegates.get(name);
      },
    },
  );
  return { client, rows };
}
