import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';

/**
 * FR-012 / FR-013 / FR-018 spec helper: in-memory stand-ins for the issuer key and
 * issuance tables with the migrations' unique constraints. Shared by the key-custody,
 * verification, issuance, standing, recognition and activation-evidence specs.
 */

export type Row = Record<string, unknown>;

function p2002() {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    // ADR-006 school predicate: `{ in: [...] }` matches any listed school.
    if (value !== null && typeof value === 'object' && 'in' in value) {
      return (value.in as unknown[]).includes(row[key]);
    }
    return row[key] === value;
  });
}

function pick(rows: Row[], where: Row, orderBy?: Row): Row[] {
  const found = rows.filter((row) => matches(row, where));
  if (!orderBy) return found;
  const [field, dir] = Object.entries(orderBy)[0];
  return [...found].sort((a, b) =>
    dir === 'desc'
      ? Number(b[field]) - Number(a[field])
      : Number(a[field]) - Number(b[field]),
  );
}

interface Query {
  where: Row;
  orderBy?: Row;
  take?: number;
  distinct?: string[];
}

/** One table: the Prisma delegate subset the services call, with unique checks on create. */
export function makeTable(
  rows: Row[],
  uniques: ((r: Row, d: Row) => boolean)[] = [],
  /** Stamp database-generated columns (a sequence) onto a new row before it is stored. */
  stamp: (row: Row, existing: Row[]) => void = () => undefined,
) {
  return {
    rows,
    findFirst: jest.fn(({ where, orderBy }: Query) =>
      Promise.resolve(pick(rows, where, orderBy)[0] ?? null),
    ),
    findMany: jest.fn(({ where, orderBy, take, distinct }: Query) => {
      let found = pick(rows, where, orderBy);
      if (distinct) {
        // Prisma `distinct` keeps the first row of each key in the ordered result.
        const seen = new Set<string>();
        found = found.filter((row) => {
          const key = JSON.stringify(distinct.map((field) => row[field]));
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      }
      return Promise.resolve(take ? found.slice(0, take) : found);
    }),
    updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
      const hit = pick(rows, where);
      hit.forEach((row) => Object.assign(row, data));
      return Promise.resolve({ count: hit.length });
    }),
    create: jest.fn(({ data }: { data: Row }) => {
      if (uniques.some((check) => rows.some((r) => check(r, data)))) {
        return Promise.reject(p2002());
      }
      const row: Row = { id: randomUUID(), created_at: new Date(), ...data };
      stamp(row, rows);
      rows.push(row);
      return Promise.resolve(row);
    }),
  };
}

/** The issuer key tables, plus any extra tables a spec adds. */
export function fakePrisma(extra: Row = {}) {
  const keys: Row[] = [];
  const events: Row[] = [];
  const client: Row = {
    transcript_issuer_keys: makeTable(keys, [
      (r, d) =>
        r.tenant_id === d.tenant_id &&
        r.issuer_id === d.issuer_id &&
        r.key_version === d.key_version,
      (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
    ]),
    transcript_issuer_key_events: makeTable(events, [
      (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
    ]),
    ...extra,
  };
  client.$transaction = jest.fn((fn: (tx: Row) => unknown) =>
    Promise.resolve(fn(client)),
  );
  return { client, keys, events };
}
