import type { PrismaService } from '../prisma/prisma.service';
import { softDeleteStudentCascade } from './student-soft-delete.helper';

/**
 * Convergence repro, module students (cycles 1-2). Fakes filter the real
 * `where`, so a write that ignores a predicate shows up as a success.
 *
 * The create-rule, PATCH date-of-birth and official-record audit cases moved to
 * student-record-writes.spec.ts (regression spec). This file keeps the
 * tenant-scope case for the soft-delete cascade.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;
type Delegate = Record<string, jest.Mock>;

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === 'OR') return (want as Where[]).some((w) => matches(row, w));
    if (want === null) return row[key] === null || row[key] === undefined;
    if (want && typeof want === 'object') {
      if ('in' in want)
        return ((want as { in: unknown[] }).in ?? []).includes(row[key]);
      return true; // relation filters are not modelled here
    }
    return row[key] === want;
  });
}

function fakeDb(tables: Record<string, Row[]>) {
  const cache: Record<string, Delegate> = {};
  const delegate = (name: string): Delegate => {
    if (!tables[name]) tables[name] = [];
    const rows = tables[name];
    return (cache[name] ??= {
      findFirst: jest.fn(
        async (a?: { where?: Where }) =>
          rows.find((r) => matches(r, a?.where)) ?? null,
      ),
      findUnique: jest.fn(
        async (a?: { where?: Where }) =>
          rows.find((r) => matches(r, a?.where)) ?? null,
      ),
      findMany: jest.fn(async (a?: { where?: Where; take?: number }) =>
        rows.filter((r) => matches(r, a?.where)).slice(0, a?.take),
      ),
      create: jest.fn(async (a: { data: Row }) => {
        const row = { id: `${name}-${rows.length + 1}`, ...a.data };
        rows.push(row);
        return row;
      }),
      update: jest.fn(async (a: { where: Where; data: Row }) => {
        const hit = rows.find((r) => matches(r, a.where));
        if (!hit) throw new Error(`${name}.update: no row matches`);
        Object.assign(hit, a.data);
        return hit;
      }),
      updateMany: jest.fn(async (a: { where?: Where; data: Row }) => {
        const hit = rows.filter((r) => matches(r, a.where));
        hit.forEach((r) => Object.assign(r, a.data));
        return { count: hit.length };
      }),
      updateManyAndReturn: jest.fn(async (a: { where?: Where; data: Row }) => {
        const hit = rows.filter((r) => matches(r, a.where));
        hit.forEach((r) => Object.assign(r, a.data));
        return hit;
      }),
    });
  };
  const db: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, key: string) => {
        if (key === '$transaction')
          return jest.fn(async (arg: unknown) =>
            typeof arg === 'function' ? arg(db) : arg,
          );
        if (key.startsWith('$'))
          return jest.fn(async () =>
            key === '$queryRaw' ? [{ present: false }] : 0,
          );
        return delegate(key);
      },
    },
  );
  return db;
}

const T = 'tenant-1';
const SCHOOL_A = 'school-a';

function baseTables(): Record<string, Row[]> {
  return {
    profiles: [{ id: 'admin-a', tenant_id: T, organization_id: SCHOOL_A }],
    tenants: [
      { id: T, timezone: 'Africa/Nairobi' },
      { id: 'tenant-other', timezone: 'UTC' },
    ],
    students: [
      {
        id: 'stu-a',
        tenant_id: T,
        organization_id: SCHOOL_A,
        profile_id: null,
        first_name: 'Asha',
        last_name: 'Mwangi',
        date_of_birth: '2012-03-04',
        deleted_at: null,
      },
    ],
  };
}

describe('students repro: write paths keep tenant scope (INV-TENANCY-001)', () => {
  it('soft-delete for a tenant that does not own the student leaves the row live (INV-TENANCY-001)', async () => {
    const tables = baseTables();
    const db = fakeDb(tables);
    const result = await softDeleteStudentCascade(
      db as never as PrismaService,
      'stu-a',
      'tenant-other',
      'admin-a',
    ).then(
      () => 'resolved',
      () => 'rejected',
    );
    expect(result).toBe('rejected');
    expect(tables.students[0].deleted_at).toBeNull();
  });
});
