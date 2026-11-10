import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';

/**
 * FR-013 / FR-012 spec helper: an in-memory stand-in for the issuer key tables with the
 * migration's unique constraints. Shared by the key-custody and verification specs.
 */

export type Row = Record<string, any>;

export function p2002() {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) =>
    value === undefined ? true : row[key] === value,
  );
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

/** In-memory stand-in for the two key tables with the migration's unique constraints. */
export function fakePrisma() {
  const keys: Row[] = [];
  const events: Row[] = [];
  const table = (rows: Row[], uniques: ((r: Row, d: Row) => boolean)[]) => ({
    findFirst: jest.fn(
      async ({ where, orderBy }) => pick(rows, where, orderBy)[0] ?? null,
    ),
    findMany: jest.fn(async ({ where, orderBy, take }) => {
      const found = pick(rows, where, orderBy);
      return take ? found.slice(0, take) : found;
    }),
    create: jest.fn(async ({ data }) => {
      if (uniques.some((check) => rows.some((r) => check(r, data))))
        throw p2002();
      const row = { id: randomUUID(), created_at: new Date(), ...data };
      rows.push(row);
      return row;
    }),
  });
  const client: Row = {
    transcript_issuer_keys: table(keys, [
      (r, d) =>
        r.tenant_id === d.tenant_id &&
        r.issuer_id === d.issuer_id &&
        r.key_version === d.key_version,
      (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
    ]),
    transcript_issuer_key_events: table(events, [
      (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
    ]),
  };
  client.$transaction = jest.fn(async (fn: (tx: Row) => unknown) => fn(client));
  return { client, keys, events };
}
