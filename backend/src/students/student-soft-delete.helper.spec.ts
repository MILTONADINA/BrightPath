import type { PrismaService } from '../prisma/prisma.service';
import { softDeleteStudentCascade } from './student-soft-delete.helper';

/**
 * Regression, module students: the soft-delete write carries the tenant and
 * live-row predicates (INV-TENANCY-001). Prisma fakes filter the real `where`
 * clause, so a write that ignores the tenant shows up as a stamped row.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === 'OR') return (want as Where[]).some((w) => matches(row, w));
    if (want === null) return row[key] === null || row[key] === undefined;
    if (want && typeof want === 'object') {
      if ('in' in want)
        return ((want as { in: unknown[] }).in ?? []).includes(row[key]);
      return true; // relation filters are not modelled by this fixture
    }
    return row[key] === want;
  });
}

function fakeDb(tables: Record<string, Row[]>) {
  const db: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, key: string) => {
        if (key === '$transaction')
          return async (arg: unknown) =>
            typeof arg === 'function' ? arg(db) : arg;
        if (key.startsWith('$'))
          return async () => (key === '$queryRaw' ? [] : 0);
        if (!tables[key]) tables[key] = [];
        const rows = tables[key];
        return {
          findFirst: async (a?: { where?: Where }) =>
            rows.find((r) => matches(r, a?.where)) ?? null,
          findUnique: async (a?: { where?: Where }) =>
            rows.find((r) => matches(r, a?.where)) ?? null,
          findMany: async (a?: { where?: Where; take?: number }) =>
            rows.filter((r) => matches(r, a?.where)).slice(0, a?.take),
          create: async (a: { data: Row }) => {
            rows.push({ ...a.data });
            return a.data;
          },
          update: async (a: { where: Where; data: Row }) => {
            const hit = rows.find((r) => matches(r, a.where));
            if (!hit) throw new Error(`${key}.update: no row matches`);
            Object.assign(hit, a.data);
            return hit;
          },
          updateMany: async (a: { where?: Where; data: Row }) => {
            const hit = rows.filter((r) => matches(r, a.where));
            hit.forEach((r) => Object.assign(r, a.data));
            return { count: hit.length };
          },
        };
      },
    },
  );
  return db;
}

const T = 'tenant-1';

function baseTables(): Record<string, Row[]> {
  return {
    tenants: [
      { id: T, timezone: 'Africa/Nairobi' },
      { id: 'tenant-other', timezone: 'UTC' },
    ],
    students: [
      {
        id: 'stu-a',
        tenant_id: T,
        organization_id: 'school-a',
        profile_id: null,
        first_name: 'Asha',
        last_name: 'Mwangi',
        date_of_birth: '2012-03-04',
        deleted_at: null,
      },
    ],
  };
}

describe('students repro: soft-delete write predicate (INV-TENANCY-001)', () => {
  it('soft-delete for a tenant that does not own the student leaves the row live (INV-TENANCY-001)', async () => {
    const tables = baseTables();
    const db = fakeDb(tables);
    const result = await softDeleteStudentCascade(
      db as never as PrismaService,
      'stu-a',
      'tenant-other',
    ).then(
      () => 'resolved',
      () => 'rejected',
    );
    expect(result).toBe('rejected');
    expect(tables.students[0].deleted_at).toBeNull();
  });

  // Positive control: the tightened predicate must still delete a live row of
  // the caller's own tenant.
  it('soft-deletes a live student of the caller tenant (positive control)', async () => {
    const tables = baseTables();
    const db = fakeDb(tables);
    await softDeleteStudentCascade(db as never as PrismaService, 'stu-a', T);
    expect(tables.students[0].deleted_at).toBeInstanceOf(Date);
  });
});
