import { Prisma } from '@prisma/client';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/**
 * An in-memory stand-in for the Prisma delegates the stock ledger uses, so the
 * specs exercise the real services against stateful tables (append, group,
 * compare-and-set) instead of canned answers.
 */
function matches(row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want && typeof want === 'object' && 'gt' in want) {
      return (row[key] as Date) > (want as { gt: Date }).gt;
    }
    return row[key] === want;
  });
}

export function table(prefix: string) {
  const rows: Row[] = [];
  let n = 0;
  return {
    rows,
    create: jest.fn(({ data }: { data: Row }) => {
      const row: Row = {
        id: `${prefix}-${++n}`,
        created_at: new Date(Date.now() + n),
        state: 'HELD',
        state_version: 1,
        ...data,
      };
      rows.push(row);
      return Promise.resolve(row);
    }),
    findFirst: jest.fn(({ where }: { where: Where }) =>
      Promise.resolve(rows.find((r) => matches(r, where)) ?? null),
    ),
    count: jest.fn(({ where }: { where: Where }) =>
      Promise.resolve(rows.filter((r) => matches(r, where)).length),
    ),
    updateMany: jest.fn(({ where, data }: { where: Where; data: Row }) => {
      const hit = rows.filter((r) => matches(r, where));
      for (const r of hit) Object.assign(r, data);
      return Promise.resolve({ count: hit.length });
    }),
    groupBy: jest.fn(({ by, where }: { by: string[]; where: Where }) => {
      const groups = new Map<string, { keys: Row; sum: Prisma.Decimal }>();
      for (const r of rows.filter((x) => matches(x, where))) {
        const keys = Object.fromEntries(by.map((k) => [k, r[k] ?? null]));
        const id = JSON.stringify(keys);
        const g = groups.get(id) ?? { keys, sum: new Prisma.Decimal(0) };
        g.sum = g.sum.plus(r.quantity as Prisma.Decimal);
        groups.set(id, g);
      }
      return Promise.resolve(
        [...groups.values()].map((g) => ({
          ...g.keys,
          _sum: { quantity: g.sum },
        })),
      );
    }),
    aggregate: jest.fn(({ where }: { where: Where }) => {
      const hit = rows.filter((x) => matches(x, where));
      const total = hit.reduce(
        (acc, r) => acc.plus(r.quantity as Prisma.Decimal),
        new Prisma.Decimal(0),
      );
      return Promise.resolve({ _sum: { quantity: hit.length ? total : null } });
    }),
  };
}

export interface FakeItem {
  id: string;
  organization_id: string | null;
  unit: string | null;
  asset_class_code: string | null;
  is_active: boolean;
}

/** A Prisma client double holding one store item and the ledger tables. */
export function createLedgerFake(item: FakeItem | null) {
  const db = {
    stock_movements: table('mov'),
    stock_reservations: table('res'),
    stock_counts: table('cnt'),
    stock_variances: table('var'),
    stock_corrections: table('cor'),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    $queryRaw: jest.fn((_sql: Prisma.Sql) =>
      Promise.resolve(item ? [item] : []),
    ),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(),
  };
  db.$transaction.mockImplementation((fn: (tx: typeof db) => unknown) =>
    fn(db),
  );
  return db;
}
