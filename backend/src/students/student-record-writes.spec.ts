import type { PrismaService } from '../prisma/prisma.service';
import type { UpdateStudentDto } from './dto/update-student.dto';
import { resolveStudentCreationCalendarDates } from './student-creation-calendar-date.helper';
import { updateActiveStudentAtomically } from './student-atomic-update.helper';
import { StudentsCoreService } from './students-core.service';

/**
 * Regression spec, module students: official-record writes keep the creation
 * invariants (INV-TIME-001) and leave an audit row in the same transaction
 * (INV-TRUTH-036). Fakes filter the real `where`, so a write that ignores a
 * predicate shows up as a success.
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
        date_of_birth: new Date('2012-03-04T00:00:00.000Z'),
        deleted_at: null,
      },
    ],
  };
}

function auditCreate(db: Record<string, unknown>): jest.Mock {
  return (db.audit_logs as Delegate).create;
}

describe('students: official-record writes keep creation invariants (INV-TIME-001 / INV-TRUTH-036)', () => {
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
    ).rejects.toThrow('cannot be in the future');
  });

  it('PATCH accepts a past date_of_birth and stores it as a calendar day (positive control)', async () => {
    const tables = baseTables();
    const db = fakeDb(tables);
    const dto: UpdateStudentDto = {
      date_of_birth: '2010-01-15',
      date_of_birth_change_reason: 'corrected from the birth certificate',
    };
    const updated = await updateActiveStudentAtomically(
      db as never as PrismaService,
      'stu-a',
      dto,
      'admin-a',
      scopeA,
    );
    expect(updated).toMatchObject({ id: 'stu-a' });
    expect(tables.students[0].date_of_birth).toEqual(
      new Date('2010-01-15T00:00:00.000Z'),
    );
  });

  it('PATCH writes an audit row for the official record in the same transaction (INV-TRUTH-036)', async () => {
    const db = fakeDb(baseTables());
    const core = new StudentsCoreService(db as never as PrismaService);
    await core.update('stu-a', { first_name: 'Renamed' }, 'admin-a', scopeA);
    expect(auditCreate(db)).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: T,
        user_id: 'admin-a',
        action: 'UPDATE',
        resource_type: 'Student',
        resource_id: 'stu-a',
        school_id: SCHOOL_A,
        changes: { fields: ['first_name'] },
      }),
    });
  });

  it('DELETE writes an audit row for the official record (INV-TRUTH-036)', async () => {
    const db = fakeDb(baseTables());
    const core = new StudentsCoreService(db as never as PrismaService);
    await core.remove('stu-a', 'admin-a', {}, T);
    expect(auditCreate(db)).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: T,
        user_id: 'admin-a',
        action: 'DELETE',
        resource_type: 'Student',
        resource_id: 'stu-a',
      }),
    });
  });

  it('a status change writes an audit row with the new status, not the personal values (INV-TRUTH-036)', async () => {
    const db = fakeDb(baseTables());
    const core = new StudentsCoreService(db as never as PrismaService);
    await core.updateStatus('stu-a', 'suspended', 'admin-a', {}, T);
    const call = auditCreate(db).mock.calls[0][0] as {
      data: Record<string, unknown>;
    };
    expect(call.data).toMatchObject({
      action: 'UPDATE',
      resource_id: 'stu-a',
      user_id: 'admin-a',
      changes: { status: 'suspended', previousStatus: undefined },
    });
    expect(JSON.stringify(call.data.changes)).not.toContain('Asha');
  });
});
