/**
 * Test support for INV-TENANCY-001 restructures: an in-memory Prisma delegate
 * whose writes and reads honour EVERY key of the `where` they receive, the way
 * Prisma's extended unique filters do (`update({ where: { id, tenant_id } })`
 * raises P2025 when the row exists but belongs to another tenant).
 *
 * A spec that hands this delegate a foreign tenant's row id proves the call
 * site's own predicate: drop `tenant_id` from the call and the foreign row is
 * written, so the spec fails.
 */
import { matches, type Row } from './in-memory-where';

export class RecordNotFound extends Error {
  readonly code = 'P2025';
  constructor(model: string) {
    super(`No ${model} record found for the where`);
  }
}

export interface ScopedRowStore {
  rows: Row[];
  update: jest.Mock;
  updateMany: jest.Mock;
  findUniqueOrThrow: jest.Mock;
  findFirst: jest.Mock;
  count: jest.Mock;
}

export function scopedRowStore(model: string, seed: Row[]): ScopedRowStore {
  const rows = seed.map((row) => ({ ...row }));
  const only = (where: Row) => {
    const hit = rows.filter((row) => matches(row, where));
    if (hit.length !== 1) throw new RecordNotFound(model);
    return hit[0];
  };
  return {
    rows,
    update: jest.fn(({ where, data }: { where: Row; data: Row }) => {
      const row = only(where);
      Object.assign(row, data);
      return Promise.resolve({ ...row });
    }),
    updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
      const hit = rows.filter((row) => matches(row, where));
      hit.forEach((row) => Object.assign(row, data));
      return Promise.resolve({ count: hit.length });
    }),
    findUniqueOrThrow: jest.fn(({ where }: { where: Row }) =>
      Promise.resolve({ ...only(where) }),
    ),
    findFirst: jest.fn(({ where }: { where: Row }) => {
      const row = rows.find((r) => matches(r, where));
      return Promise.resolve(row ? { ...row } : null);
    }),
    count: jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(rows.filter((row) => matches(row, where)).length),
    ),
  };
}
