import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import * as bulkPolicy from './attendance-bulk-policy.helper';
import { AttendanceMarkService } from './attendance-mark.service';
import { createAttendanceMarkAuthorization } from './attendance-mark-authorization.helper';

type RecordRow = {
  id: string;
  tenant_id: string;
  class_id: string;
  organization_id?: string;
  date: Date;
  marked_by: string;
  marked_at: Date;
  status: string;
  updated_at: Date;
};
type EntryRow = {
  id: string;
  tenant_id: string;
  attendance_record_id: string;
  student_id: string;
  status: string;
};

// These specs drive the bulk commit for a school that approved bulk marking
// (BP-ATTENDANCE-BULK-001); the refusal path is covered in attendance-mark.service.spec.ts.
let bulkPolicySpy: jest.SpyInstance;
beforeEach(() => {
  bulkPolicySpy = jest
    .spyOn(bulkPolicy, 'isAttendanceBulkMarkingApproved')
    .mockReturnValue(true);
});
afterEach(() => {
  bulkPolicySpy.mockRestore();
});

describe('bulk attendance commit atomicity', () => {
  const TENANT = '11111111-1111-4111-8111-111111111111';
  const OTHER_TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const USER = '22222222-2222-4222-8222-222222222222';
  const CLASS = '33333333-3333-4333-8333-333333333333';
  const ORGANIZATION = '66666666-6666-4666-8666-666666666666';
  const STUDENT_A = '44444444-4444-4444-8444-444444444444';
  const STUDENT_B = '55555555-5555-4555-8555-555555555555';
  const DATE = new Date('2026-08-14T00:00:00.000Z');
  const AUTHORIZATION = createAttendanceMarkAuthorization({
    userId: USER,
    tenantId: TENANT,
    authorizedRoleRows: [{ role: 'teacher', organization_id: ORGANIZATION }],
    organizationScope: {
      tenantWide: false,
      organizationIds: [ORGANIZATION],
    },
  });

  function statefulService() {
    const records: RecordRow[] = [
      {
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        tenant_id: OTHER_TENANT,
        class_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        organization_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
        date: new Date(DATE),
        marked_by: 'other-user',
        marked_at: new Date(),
        status: 'completed',
        updated_at: new Date('2026-08-24T07:00:00.000Z'),
      },
    ];
    const entries: EntryRow[] = [
      {
        id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        tenant_id: OTHER_TENANT,
        attendance_record_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        student_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
        status: 'present',
      },
    ];
    let failNextEntry = false;

    const recordApi = {
      upsert: jest.fn(async ({ where, create }: any) => {
        const key = where.tenant_id_class_id_date;
        let row = records.find(
          (candidate) =>
            candidate.tenant_id === key.tenant_id &&
            candidate.class_id === key.class_id &&
            candidate.date.getTime() === new Date(key.date).getTime(),
        );
        if (!row) {
          row = {
            ...create,
            id: `record-${records.length}`,
            updated_at: new Date('2026-08-24T07:00:00.000Z'),
          } as RecordRow;
          records.push(row);
        }
        return { ...row };
      }),
      updateMany: jest.fn(async ({ where, data }: any) => {
        const ids =
          typeof where.id === 'string' ? [where.id] : (where.id?.in ?? []);
        const row = records.find(
          (candidate) =>
            ids.includes(candidate.id) &&
            candidate.tenant_id === where.tenant_id &&
            // FR-016: the leaf predicate is honoured like PostgreSQL would.
            (typeof where.organization_id !== 'string' ||
              candidate.organization_id === where.organization_id),
        );
        if (!row) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      }),
      findMany: jest.fn(async ({ where }: any) =>
        records
          .filter(
            (row) =>
              where.id.in.includes(row.id) &&
              row.tenant_id === where.tenant_id &&
              (!where.organization_id ||
                (typeof where.organization_id === 'string'
                  ? row.organization_id === where.organization_id
                  : where.organization_id.not === null
                    ? row.organization_id != null
                    : where.organization_id.in.includes(row.organization_id))),
          )
          .map(({ id, updated_at, organization_id, status }) => ({
            id,
            updated_at,
            organization_id,
            status,
          })),
      ),
    };
    const entryApi = {
      findMany: jest.fn(async ({ where }: any) => {
        // The upsert asks for exact (record, student) pairs under OR.
        const asked = (row: (typeof entries)[number]) =>
          where.OR
            ? where.OR.some(
                (pair: any) =>
                  pair.attendance_record_id === row.attendance_record_id &&
                  pair.student_id === row.student_id,
              )
            : [where.attendance_record_id].includes(row.attendance_record_id) &&
              where.student_id.in.includes(row.student_id);
        return entries
          .filter(
            (row) =>
              asked(row) &&
              row.tenant_id === where.tenant_id &&
              (!where.status || row.status === where.status),
          )
          .map((row) => ({ ...row }));
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const row = entries.find((candidate) => candidate.id === where.id)!;
        Object.assign(row, data);
        return { ...row };
      }),
      upsert: jest.fn(async ({ where, create, update }: any) => {
        if (failNextEntry) {
          failNextEntry = false;
          throw new Error('WRITER-A-ENTRY-WRITE-FAILED');
        }
        const key = where.attendance_record_id_student_id;
        let row = entries.find(
          (candidate) =>
            candidate.attendance_record_id === key.attendance_record_id &&
            candidate.student_id === key.student_id,
        );
        if (row) {
          Object.assign(row, update);
        } else {
          row = { ...create, id: `entry-${entries.length}` } as EntryRow;
          entries.push(row);
        }
        return { ...row };
      }),
    };
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      // R113-37: markBulkAttendance resolves the tenant's IANA zone to reject a
      // day that is future on the TENANT's calendar (DATE above is in the past,
      // so the guard passes and the atomicity assertions are unaffected).
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      class_sections: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 'section-1', class_teacher_id: 'staff-writer-tag' },
          ]),
      },
      staff: {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-writer-tag' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          class_teacher_id: 'staff-writer-tag',
          organization_id: ORGANIZATION,
        }),
      },
      class_subjects: { findFirst: jest.fn() },
      student_enrollments: {
        findMany: jest
          .fn()
          .mockImplementation(({ where }: any) =>
            Promise.resolve(
              where.student_id.in.map((student_id: string) => ({ student_id })),
            ),
          ),
      },
      attendance_records: recordApi,
      attendance_entries: entryApi,
      students: {
        findMany: jest
          .fn()
          .mockImplementation(({ where }: any) =>
            Promise.resolve(where.id.in.map((id: string) => ({ id }))),
          ),
      },
      student_guardians: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(async (callback: (tx: any) => Promise<unknown>) => {
        const recordsBefore = records.map((row) => ({ ...row }));
        const entriesBefore = entries.map((row) => ({ ...row }));
        try {
          return await callback({
            classes: (prisma as any).classes,
            class_sections: (prisma as any).class_sections,
            class_subjects: (prisma as any).class_subjects,
            staff: (prisma as any).staff,
            student_enrollments: (prisma as any).student_enrollments,
            attendance_records: recordApi,
            attendance_entries: entryApi,
          });
        } catch (error) {
          records.splice(0, records.length, ...recordsBefore);
          entries.splice(0, entries.length, ...entriesBefore);
          throw error;
        }
      }),
    } as unknown as PrismaService;
    const audit = new AuditService(prisma);
    jest.spyOn(audit, 'log').mockImplementation(() => undefined);
    const service = new AttendanceMarkService(prisma, audit);

    return {
      service,
      records,
      entries,
      failOnce: () => {
        failNextEntry = true;
      },
      tenantRecords: () => records.filter((row) => row.tenant_id === TENANT),
      tenantEntries: () => entries.filter((row) => row.tenant_id === TENANT),
      otherRecord: () => records[0],
      otherEntry: () => entries[0],
    };
  }

  it('rolls back the session when an entry write fails after parent upsert', async () => {
    const db = statefulService();
    db.failOnce();

    await expect(
      db.service.markBulkAttendance(
        AUTHORIZATION,
        CLASS,
        DATE,
        [STUDENT_A, STUDENT_B],
        'present',
      ),
    ).rejects.toThrow('WRITER-A-ENTRY-WRITE-FAILED');

    expect(db.tenantRecords()).toHaveLength(0);
    expect(db.tenantEntries()).toHaveLength(0);
    expect(db.records).toHaveLength(1);
    expect(db.entries).toHaveLength(1);
    expect(db.otherRecord()).toMatchObject({
      tenant_id: OTHER_TENANT,
      status: 'completed',
    });
    expect(db.otherEntry()).toMatchObject({
      tenant_id: OTHER_TENANT,
      status: 'present',
    });
  });

  it('commits completed only with every mark and refuses a bulk re-mark that would overwrite it', async () => {
    const db = statefulService();

    const created = await db.service.markBulkAttendance(
      AUTHORIZATION,
      CLASS,
      DATE,
      [STUDENT_A, STUDENT_B],
      'present',
    );
    expect(created).toHaveLength(2);
    expect(db.tenantRecords()).toHaveLength(1);
    expect(db.tenantRecords()[0].status).toBe('completed');
    expect(db.tenantEntries()).toHaveLength(2);
    expect(db.tenantEntries().map((row) => row.status)).toEqual([
      'present',
      'present',
    ]);

    // BP-ATTENDANCE-BULK-001: a bulk re-mark never overwrites a mark already
    // committed to this register; a correction takes the reasoned correction path.
    await expect(
      db.service.markBulkAttendance(
        AUTHORIZATION,
        CLASS,
        DATE,
        [STUDENT_A, STUDENT_B],
        'absent',
      ),
    ).rejects.toMatchObject({ code: 'ATTENDANCE.BULK.ALREADY_MARKED' });
    expect(db.tenantRecords()).toHaveLength(1);
    expect(db.tenantRecords()[0].status).toBe('completed');
    expect(db.tenantEntries()).toHaveLength(2);
    expect(db.tenantEntries().map((row) => row.status)).toEqual([
      'present',
      'present',
    ]);
    expect(db.records).toHaveLength(2);
    expect(db.entries).toHaveLength(3);
    expect(db.otherEntry().status).toBe('present');
  });

  it('allows a genuine retry after rollback and persists the complete roster', async () => {
    const db = statefulService();
    db.failOnce();
    await expect(
      db.service.markBulkAttendance(
        AUTHORIZATION,
        CLASS,
        DATE,
        [STUDENT_A, STUDENT_B],
        'present',
      ),
    ).rejects.toThrow('WRITER-A-ENTRY-WRITE-FAILED');

    const retried = await db.service.markBulkAttendance(
      AUTHORIZATION,
      CLASS,
      DATE,
      [STUDENT_A, STUDENT_B],
      'present',
    );
    expect(retried).toHaveLength(2);
    expect(db.tenantRecords()).toHaveLength(1);
    expect(db.tenantRecords()[0].status).toBe('completed');
    expect(db.tenantEntries()).toHaveLength(2);
    expect(
      db
        .tenantEntries()
        .map((row) => row.student_id)
        .sort(),
    ).toEqual([STUDENT_A, STUDENT_B].sort());
    expect(db.records).toHaveLength(2);
    expect(db.entries).toHaveLength(3);
    expect(db.otherRecord().tenant_id).toBe(OTHER_TENANT);
  });
});
