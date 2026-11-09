import type { PrismaService } from '../prisma/prisma.service';
import type { UpdateStudentDto } from './dto/update-student.dto';
import { resolveStudentCreationCalendarDates } from './student-creation-calendar-date.helper';
import { softDeleteStudentCascade } from './student-soft-delete.helper';
import { updateActiveStudentAtomically } from './student-atomic-update.helper';
import { StudentsCoreService } from './students-core.service';

/**
 * Convergence repro, module students (cycles 1-2). Fakes filter the real
 * `where`, so a write that ignores a predicate shows up as a success.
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
const scopeA = { tenantWide: false, organizationIds: [SCHOOL_A] };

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

describe('students repro: write paths keep creation invariants (INV-TIME-001 / TENANCY-001 / VERIFY-068)', () => {
  it('create rejects a future date_of_birth (baseline: the create rule the update must match)', async () => {
    const db = fakeDb(baseTables());
    await expect(
      resolveStudentCreationCalendarDates(db as never as PrismaService, T, {
        dateOfBirth: '2099-01-01',
        enrollmentDate: '2026-08-17',
      }),
    ).rejects.toThrow('cannot be in the future');
  });

  it('PATCH refuses a future date_of_birth that create refuses (INV-TIME-001 parity)', async () => {
    const db = fakeDb(baseTables());
    const dto: UpdateStudentDto = { date_of_birth: '2099-01-01' };
    await expect(
      updateActiveStudentAtomically(
        db as never as PrismaService,
        'stu-a',
        dto,
        'admin-a',
        scopeA,
      ),
    ).rejects.toThrow();
  });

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

  it('PATCH writes an audit row for the official record (INV-VERIFY-068 unaudited mutation)', async () => {
    const db = fakeDb(baseTables());
    const core = new StudentsCoreService(db as never as PrismaService);
    await core.update('stu-a', { first_name: 'Renamed' }, 'admin-a', scopeA);
    expect((db.audit_logs as Delegate).create).toHaveBeenCalled();
  });

  it('DELETE writes an audit row for the official record (INV-VERIFY-068 unaudited mutation)', async () => {
    const db = fakeDb(baseTables());
    const core = new StudentsCoreService(db as never as PrismaService);
    await core.remove('stu-a', 'admin-a', {}, T);
    expect((db.audit_logs as Delegate).create).toHaveBeenCalled();
  });
});
