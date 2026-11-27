import type { PrismaService } from '../prisma/prisma.service';
import { StudentsProfileService } from './students-profile.service';

/**
 * Regression, module students: a by-profile read answers an unlinked child
 * exactly like a missing one (INV-TENANCY-013). Fakes apply the real `where`.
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
        if (key.startsWith('$')) return async () => 0;
        if (!tables[key]) tables[key] = [];
        const rows = tables[key];
        const find = async (a?: { where?: Where }) =>
          rows.find((r) => matches(r, a?.where)) ?? null;
        return {
          findFirst: find,
          findUnique: find,
          findMany: async (a?: { where?: Where; take?: number }) =>
            rows.filter((r) => matches(r, a?.where)).slice(0, a?.take),
        };
      },
    },
  );
  return db;
}

const T = 'tenant-1';
const SCHOOL_A = 'school-a';

describe('students by-profile read: unlinked child answers like missing (INV-TENANCY-013)', () => {
  it('a parent asking about an unlinked student gets the same answer as for a missing profile (INV-TENANCY-013)', async () => {
    const db = fakeDb({
      students: [
        {
          id: 'stu-x',
          profile_id: 'prof-x',
          tenant_id: T,
          organization_id: SCHOOL_A,
          deleted_at: null,
        },
      ],
      guardians: [],
      student_guardians: [],
    });
    const svc = new StudentsProfileService(db as never as PrismaService);
    const caller = { userId: 'parent-u', roles: ['parent'] };
    const missing = await svc.getByProfile('prof-none', T, caller);
    const unlinked = await svc.getByProfile('prof-x', T, caller).then(
      (v) => v,
      (e: unknown) => e,
    );
    expect(unlinked).toEqual(missing);
  });

  // Positive control: a linked parent still reads the child record.
  it('a linked parent still reads the child record (positive control)', async () => {
    const db = fakeDb({
      students: [
        {
          id: 'stu-x',
          profile_id: 'prof-x',
          tenant_id: T,
          organization_id: SCHOOL_A,
          deleted_at: null,
        },
      ],
      guardians: [{ id: 'g-1', user_id: 'parent-u', tenant_id: T }],
      student_guardians: [
        { guardian_id: 'g-1', student_id: 'stu-x', tenant_id: T },
      ],
    });
    const svc = new StudentsProfileService(db as never as PrismaService);
    const caller = { userId: 'parent-u', roles: ['parent'] };
    const result = (await svc.getByProfile('prof-x', T, caller)) as Row | null;
    expect(result).toMatchObject({ id: 'stu-x' });
  });
});
