import { ConflictException, ForbiddenException } from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { commitBulkAttendance } from './attendance-mark-transaction.helper';
import { createAttendanceMarkAuthorization } from './attendance-mark-authorization.helper';
import { upsertAttendanceEntriesInTransaction } from './attendance-entry-transaction.helper';
import { AttendanceRecordsService } from './attendance-records.service';
import { attendanceRecordReadWhere } from './attendance-read-scope.helper';
import { ATTENDANCE_LEAF_MISMATCH } from './attendance-leaf-scope.helper';
import { deleteUnapprovedAttendanceRecord } from '../sync/sync-attendance-record-delete.helper';

/**
 * features/feature-01 FR-016 (INV-TENANCY-001, ADR-006, INV-AUTHZ-022) for the
 * LEGACY attendance tables: attendance_records and attendance_entries carry the
 * school leaf (20261126130000_feature01_fr016_attendance_leaf_scope.sql), and
 * every read and write of the live legacy mark path predicates tenant_id AND
 * organization_id. The backend runs as service_role and bypasses RLS, so the
 * predicate is the boundary.
 *
 * Only Prisma is doubled, by a small two-school in-memory table that honours
 * the where clauses the way PostgreSQL would; the class-authorization helper is
 * doubled to return the class's school (its own suite covers role logic).
 */
jest.mock('./attendance-class-ownership.helper', () => ({
  ...jest.requireActual('./attendance-class-ownership.helper'),
  resolveAttendanceClassOrganizationFromSnapshot: jest.fn(
    async (_db: unknown, _user: string, classId: string) =>
      classId === 'class-b' ? 'org-b' : 'org-a',
  ),
  resolveAuthorizedAttendanceClassOrganization: jest.fn(
    async (_db: unknown, _user: string, classId: string) =>
      classId === 'class-b' ? 'org-b' : 'org-a',
  ),
}));
jest.mock('./attendance-entries-enrollment.helper', () => ({
  ...jest.requireActual('./attendance-entries-enrollment.helper'),
  validateStudentEnrollmentsForClass: jest.fn().mockResolvedValue(undefined),
}));

type Row = Record<string, any>;
const TENANT = 'tenant-1';
const ORG_A = 'org-a';
const ORG_B = 'org-b';
const DATE = new Date('2026-08-14T00:00:00.000Z');

function cond(value: unknown, c: unknown): boolean {
  if (c === undefined) return true;
  if (c instanceof Date) {
    return value instanceof Date && value.getTime() === c.getTime();
  }
  if (c && typeof c === 'object') {
    const o = c as Row;
    if ('in' in o) return (o.in as unknown[]).includes(value);
    if ('not' in o) return (value ?? null) !== o.not;
    if ('gte' in o || 'lt' in o) {
      const t = (value as Date).getTime();
      return (!o.gte || t >= o.gte.getTime()) && (!o.lt || t < o.lt.getTime());
    }
    throw new Error(`fake: unsupported condition ${JSON.stringify(c)}`);
  }
  return (value ?? null) === c;
}
const matches = (row: Row, where: Row = {}) =>
  Object.entries(where).every(([k, c]) => cond(row[k], c));

/** Two schools, one tenant; every call is recorded for the predicate sweep. */
function twoSchoolDb(seed: { records?: Row[]; entries?: Row[] } = {}) {
  const records: Row[] = (seed.records ?? []).map((r) => ({ ...r }));
  const entries: Row[] = (seed.entries ?? []).map((e) => ({ ...e }));
  const calls: { model: string; method: string; arg: Row }[] = [];
  let n = 0;
  const rec = (model: string, method: string, arg: Row) =>
    calls.push({ model, method, arg });
  const version = new Date('2026-08-24T07:00:00.000Z');

  const attendance_records = {
    findMany: jest.fn(async (arg: Row) => {
      rec('attendance_records', 'findMany', arg);
      return records
        .filter((r) => matches(r, arg.where))
        .map((r) => ({ ...r }));
    }),
    findFirst: jest.fn(async (arg: Row) => {
      rec('attendance_records', 'findFirst', arg);
      const r = records.find((x) => matches(x, arg.where));
      return r ? { ...r, attendance_entries: [] } : null;
    }),
    upsert: jest.fn(async (arg: Row) => {
      rec('attendance_records', 'upsert', arg);
      const key = arg.where.tenant_id_class_id_date;
      let r = records.find((x) => matches(x, key));
      if (!r) {
        r = { id: `rec-${++n}`, updated_at: version, ...arg.create };
        records.push(r);
      }
      return { ...r };
    }),
    updateMany: jest.fn(async (arg: Row) => {
      rec('attendance_records', 'updateMany', arg);
      const hit = records.filter((r) => matches(r, arg.where));
      hit.forEach((r) => Object.assign(r, arg.data));
      return { count: hit.length };
    }),
    deleteMany: jest.fn(async (arg: Row) => {
      rec('attendance_records', 'deleteMany', arg);
      const hit = records.filter((r) => matches(r, arg.where));
      hit.forEach((r) => records.splice(records.indexOf(r), 1));
      return { count: hit.length };
    }),
  };
  const attendance_entries = {
    findMany: jest.fn(async (arg: Row) => {
      rec('attendance_entries', 'findMany', arg);
      return entries
        .filter((e) => matches(e, arg.where))
        .map((e) => ({ ...e }));
    }),
    update: jest.fn(async (arg: Row) => {
      rec('attendance_entries', 'update', arg);
      const e = entries.find((x) => matches(x, arg.where));
      if (!e) throw new Error('fake: P2025 record to update not found');
      Object.assign(e, arg.data);
      return { ...e };
    }),
    upsert: jest.fn(async (arg: Row) => {
      rec('attendance_entries', 'upsert', arg);
      const { attendance_record_id_student_id: key, ...filters } = arg.where;
      const e = entries.find((x) => matches(x, key));
      if (e && !matches(e, filters)) {
        throw new Error('fake: P2002 unique violation outside the predicate');
      }
      if (e) {
        Object.assign(e, arg.update);
        return { ...e };
      }
      const created = { id: `ent-${++n}`, ...arg.create };
      entries.push(created);
      return { ...created };
    }),
  };
  const db = {
    attendance_records,
    attendance_entries,
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(db)),
  };
  return { db, records, entries, calls };
}

const authorization = () =>
  createAttendanceMarkAuthorization({
    userId: 'teacher-a',
    tenantId: TENANT,
    authorizedRoleRows: [{ role: 'teacher', organization_id: ORG_A }],
    organizationScope: { tenantWide: false, organizationIds: [ORG_A] },
  });

const markArgs = (classId = 'class-a', organizationId = ORG_A) => ({
  authorization: authorization(),
  classId,
  organizationId,
  date: DATE,
  studentIds: ['learner-1', 'learner-2'],
  status: 'present',
});

/** Every where/data an attendance model statement carried. */
function scopes(calls: { model: string; method: string; arg: Row }[]) {
  return calls.flatMap(({ model, method, arg }) => {
    if (method === 'upsert' && model === 'attendance_records') {
      return [{ model, method, scope: arg.create }];
    }
    if (method === 'upsert') {
      return [
        { model, method, scope: arg.where },
        { model, method, scope: arg.create },
      ];
    }
    return [{ model, method, scope: arg.where }];
  });
}

describe('FR-016 INV-TENANCY-001 INV-AUTHZ-022 legacy attendance tables carry the school leaf', () => {
  it('FR-016 INV-TENANCY-001: the migration adds, backfills and indexes organization_id on attendance, attendance_records and attendance_entries, and Prisma mirrors it', () => {
    const sql = readFileSync(
      join(
        __dirname,
        '../../../supabase/migrations/20261126130000_feature01_fr016_attendance_leaf_scope.sql',
      ),
      'utf8',
    );
    const schema = readFileSync(
      join(__dirname, '../../prisma/schema.prisma'),
      'utf8',
    );
    for (const table of [
      'attendance',
      'attendance_records',
      'attendance_entries',
    ]) {
      expect(sql).toContain(
        `ALTER TABLE public.${table} ADD COLUMN IF NOT EXISTS organization_id uuid;`,
      );
      expect(sql).toContain(`ON public.${table} (tenant_id, organization_id);`);
      expect(sql).toContain(
        `ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`,
      );
      const model = schema.match(new RegExp(`model ${table} \\{[^}]*\\}`))?.[0];
      expect(model).toMatch(/organization_id\s+String\?\s+@db\.Uuid/);
      expect(model).toContain('@@index([tenant_id, organization_id]');
    }
    // Fail closed: every backfill join requires the same tenant on both sides.
    expect(sql.match(/c\.tenant_id = [ra]\.tenant_id/g)).toHaveLength(2);
    expect(sql).toContain('r.tenant_id = e.tenant_id');
  });
});

describe('FR-016 INV-AUTHZ-022 INV-TENANCY-001 legacy bulk mark path (attendance_records + attendance_entries)', () => {
  it('FR-016 INV-AUTHZ-022: every attendance_records/attendance_entries read and write of the mark path predicates tenant_id AND the school leaf', async () => {
    const { db, records, entries, calls } = twoSchoolDb();
    await commitBulkAttendance(db as unknown as PrismaService, markArgs());

    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG_A,
      status: 'completed',
    });
    expect(entries.map((e) => [e.tenant_id, e.organization_id])).toEqual([
      [TENANT, ORG_A],
      [TENANT, ORG_A],
    ]);
    const swept = scopes(calls);
    // register upsert, prior-mark read, approved/leaf guard, existing-entry
    // read, two entry upserts, version read + CAS, completion update.
    expect(swept.length).toBeGreaterThanOrEqual(9);
    for (const { model, method, scope } of swept) {
      expect({ model, method, tenant: scope.tenant_id }).toEqual({
        model,
        method,
        tenant: TENANT,
      });
      const leaf = scope.organization_id;
      const leaves =
        leaf && typeof leaf === 'object' && 'in' in leaf ? leaf.in : [leaf];
      expect({ model, method, leaves }).toEqual({
        model,
        method,
        leaves: [ORG_A],
      });
    }
  });

  it('FR-016 INV-AUTHZ-022 cross-school refusal: a school-A mark never writes into a class-day register stamped with sibling school B', async () => {
    const { db, records, entries } = twoSchoolDb({
      records: [
        {
          id: 'rec-b',
          tenant_id: TENANT,
          organization_id: ORG_B,
          class_id: 'class-a',
          date: DATE,
          status: 'draft',
          updated_at: new Date('2026-08-24T07:00:00.000Z'),
        },
      ],
      entries: [
        {
          id: 'ent-b',
          tenant_id: TENANT,
          organization_id: ORG_B,
          attendance_record_id: 'rec-b',
          student_id: 'learner-1',
          status: 'absent',
        },
      ],
    });
    await expect(
      commitBulkAttendance(db as unknown as PrismaService, markArgs()),
    ).rejects.toThrow(new ForbiddenException(ATTENDANCE_LEAF_MISMATCH));
    expect(db.attendance_entries.findMany).not.toHaveBeenCalled();
    expect(db.attendance_entries.upsert).not.toHaveBeenCalled();
    expect(records[0]).toMatchObject({
      organization_id: ORG_B,
      status: 'draft',
    });
    expect(entries).toEqual([
      expect.objectContaining({ id: 'ent-b', status: 'absent' }),
    ]);
  });

  it('FR-016 INV-TENANCY-001: a register whose leaf the backfill left NULL (ambiguous school) is refused, never treated as a wildcard', async () => {
    const { db, entries } = twoSchoolDb({
      records: [
        {
          id: 'rec-null',
          tenant_id: TENANT,
          organization_id: null,
          class_id: 'class-a',
          date: DATE,
          status: 'draft',
          updated_at: new Date('2026-08-24T07:00:00.000Z'),
        },
      ],
    });
    await expect(
      commitBulkAttendance(db as unknown as PrismaService, markArgs()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(entries).toHaveLength(0);
  });
});

describe('FR-016 INV-AUTHZ-022 INV-TENANCY-001 legacy entry and register writes', () => {
  const register = (
    id: string,
    organization_id: string | null,
    classId = 'class-a',
  ) => ({
    id,
    tenant_id: TENANT,
    organization_id,
    class_id: classId,
    date: DATE,
    status: 'draft',
    updated_at: new Date('2026-08-24T07:00:00.000Z'),
  });

  it("FR-016 INV-TENANCY-001: an entry takes its register's leaf and never touches the same learner's entry in a sibling school's register", async () => {
    const { db, entries } = twoSchoolDb({
      records: [register('rec-a', ORG_A), register('rec-b', ORG_B, 'class-b')],
      entries: [
        {
          id: 'ent-b',
          tenant_id: TENANT,
          organization_id: ORG_B,
          attendance_record_id: 'rec-b',
          student_id: 'learner-1',
          status: 'absent',
        },
      ],
    });
    await upsertAttendanceEntriesInTransaction(
      db as never,
      [
        {
          tenant_id: TENANT,
          attendance_record_id: 'rec-a',
          student_id: 'learner-1',
          status: 'present',
        },
      ],
      TENANT,
    );
    expect(entries).toEqual([
      expect.objectContaining({
        id: 'ent-b',
        organization_id: ORG_B,
        status: 'absent',
      }),
      expect.objectContaining({
        attendance_record_id: 'rec-a',
        organization_id: ORG_A,
        status: 'present',
      }),
    ]);
  });

  it('FR-016 INV-AUTHZ-022 cross-school refusal: a direct entry into a register stamped with a school other than its authorized class school is refused before any entry write', async () => {
    const { db, entries } = twoSchoolDb({
      records: [register('rec-x', ORG_B, 'class-a')],
    });
    const service = new AttendanceRecordsService(
      db as unknown as PrismaService,
    );
    await expect(
      service.upsertEntry(
        {
          tenant_id: TENANT,
          attendance_record_id: 'rec-x',
          student_id: 'learner-1',
          status: 'present',
        },
        TENANT,
        'teacher-a',
        ['teacher'],
      ),
    ).rejects.toThrow(new ForbiddenException(ATTENDANCE_LEAF_MISMATCH));
    expect(db.attendance_entries.upsert).not.toHaveBeenCalled();
    expect(entries).toHaveLength(0);
  });

  it('FR-016 INV-AUTHZ-022: PATCH and DELETE of a register predicate tenant_id AND its leaf; a sibling-school register is refused and left unchanged', async () => {
    const { db, records } = twoSchoolDb({
      records: [register('rec-a', ORG_A), register('rec-x', ORG_B, 'class-a')],
    });
    const service = new AttendanceRecordsService(
      db as unknown as PrismaService,
    );

    await service.updateRecord(
      'rec-a',
      { notes: 'checked' },
      TENANT,
      'teacher-a',
      ['teacher'],
    );
    expect(db.attendance_records.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'rec-a',
          tenant_id: TENANT,
          organization_id: ORG_A,
        }),
      }),
    );
    await expect(
      service.updateRecord('rec-x', { notes: 'hijack' }, TENANT, 'teacher-a', [
        'teacher',
      ]),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.removeRecord('rec-x', TENANT, 'teacher-a', ['teacher']),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(records.find((r) => r.id === 'rec-x')).toMatchObject({
      organization_id: ORG_B,
    });
    expect(records.find((r) => r.id === 'rec-x')?.notes).toBeUndefined();

    await service.removeRecord('rec-a', TENANT, 'teacher-a', ['teacher']);
    expect(db.attendance_records.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'rec-a',
        tenant_id: TENANT,
        organization_id: ORG_A,
        status: { not: 'approved' },
      },
    });
    expect(records.map((r) => r.id)).toEqual(['rec-x']);
  });

  it('FR-016 INV-TENANCY-001: the offline register DELETE predicates tenant_id AND the leaf, and refuses an unresolved leaf', async () => {
    const executeRaw = jest.fn().mockResolvedValue(1);
    await deleteUnapprovedAttendanceRecord(
      {
        attendance_records: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ status: 'draft', organization_id: ORG_A }),
        },
        $executeRaw: executeRaw,
      } as never,
      'rec-a',
      TENANT,
    );
    expect((executeRaw.mock.calls[0][0] as string[]).join('?')).toContain(
      'tenant_id = ?::uuid AND organization_id = ?::uuid',
    );
    expect(executeRaw.mock.calls[0].slice(1)).toEqual(['rec-a', TENANT, ORG_A]);

    await expect(
      deleteUnapprovedAttendanceRecord(
        {
          attendance_records: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ status: 'draft', organization_id: null }),
          },
          $executeRaw: executeRaw,
        } as never,
        'rec-null',
        TENANT,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(executeRaw).toHaveBeenCalledTimes(1);
  });

  it('FR-016 INV-AUTHZ-022: a register version advance that lost its leaf conflicts instead of writing', async () => {
    const { db } = twoSchoolDb({ records: [register('rec-a', ORG_A)] });
    // The register moves to another school between the guard and the CAS.
    const realFind = db.attendance_records.findMany.getMockImplementation()!;
    db.attendance_records.findMany
      .mockImplementationOnce(realFind)
      .mockImplementationOnce(async () => []);
    await expect(
      upsertAttendanceEntriesInTransaction(
        db as never,
        [
          {
            tenant_id: TENANT,
            attendance_record_id: 'rec-a',
            student_id: 'learner-1',
            status: 'present',
          },
        ],
        TENANT,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('FR-016 INV-AUTHZ-022 INV-TENANCY-001 legacy register reads', () => {
  const readPrisma = (
    rows: { role: string; organization_id: string | null }[],
  ) =>
    ({
      user_roles: { findMany: jest.fn().mockResolvedValue(rows) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
    }) as unknown as PrismaService;

  it("FR-016 INV-AUTHZ-022: a school-scoped reader's register predicate carries tenant_id and that school's leaf on the register itself", async () => {
    const where = await attendanceRecordReadWhere(
      readPrisma([{ role: 'principal', organization_id: ORG_A }]),
      TENANT,
      'principal-a',
      ['principal'],
    );
    expect(where.tenant_id).toBe(TENANT);
    expect(where.OR).toEqual([
      {
        organization_id: ORG_A,
        classes: { is: { tenant_id: TENANT, organization_id: ORG_A } },
      },
    ]);
  });

  it('FR-016 INV-TENANCY-001: a tenant-wide reader never matches a register with an unresolved (NULL) leaf', async () => {
    const where = await attendanceRecordReadWhere(
      readPrisma([{ role: 'admin', organization_id: null }]),
      TENANT,
      'admin-1',
      ['admin'],
    );
    expect(where.OR).toEqual([
      {
        organization_id: { not: null },
        classes: { is: { tenant_id: TENANT } },
      },
    ]);
  });
});
