import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';

/**
 * FR-012 / FR-013 / FR-018 spec helper: in-memory stand-ins for the issuer key and
 * issuance tables with the migrations' unique constraints. Shared by the key-custody,
 * verification and issuance specs.
 */

export type Row = Record<string, any>;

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
    if (value && typeof value === 'object' && 'in' in value) {
      return (value.in as unknown[]).includes(row[key]);
    }
    return row[key] === value;
  });
}

function pick(rows: Row[], where: Row, orderBy?: Row) {
  let found = rows.filter((row) => matches(row, where));
  if (orderBy) {
    const [field, dir] = Object.entries(orderBy)[0];
    found = [...found].sort((a, b) =>
      dir === 'desc' ? b[field] - a[field] : a[field] - b[field],
    );
  }
  return found;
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
    findFirst: jest.fn(
      async ({ where, orderBy }) => pick(rows, where, orderBy)[0] ?? null,
    ),
    findMany: jest.fn(async ({ where, orderBy, take, distinct }) => {
      let found = pick(rows, where, orderBy);
      if (distinct) {
        // Prisma `distinct` keeps the first row of each key in the ordered result.
        const seen = new Set<string>();
        found = found.filter((row) => {
          const key = JSON.stringify(
            (distinct as string[]).map((field) => row[field]),
          );
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      }
      return take ? found.slice(0, take) : found;
    }),
    updateMany: jest.fn(async ({ where, data }) => {
      const hit = pick(rows, where);
      hit.forEach((row) => Object.assign(row, data));
      return { count: hit.length };
    }),
    create: jest.fn(async ({ data }) => {
      if (uniques.some((check) => rows.some((r) => check(r, data))))
        throw p2002();
      const row = { id: randomUUID(), created_at: new Date(), ...data };
      stamp(row, rows);
      rows.push(row);
      return row;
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
  client.$transaction = jest.fn(async (fn: (tx: Row) => unknown) => fn(client));
  return { client, keys, events };
}
