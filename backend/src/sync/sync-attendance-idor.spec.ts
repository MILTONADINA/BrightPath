import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { ForbiddenException } from '@nestjs/common';
import { SyncPushAttendanceDto } from './dto/sync-push-attendance.dto';
import { upsertAttendance } from './sync-upsert.runners';
import {
  capturingTeacher,
  ORGANIZATION_1_TEACHER_CAPTURE,
} from '../attendance/attendance-capture-grant.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

type AttendanceRecord = {
  id: string;
  tenant_id: string;
  class_id: string;
  organization_id: string;
  date: Date;
  status: string;
  notes: string;
  updated_at: Date;
};

type AttendanceEntry = {
  attendance_record_id: string;
  student_id: string;
  tenant_id: string;
  status: string;
};

describe('offline attendance object identity', () => {
  const TENANT = '11111111-1111-4111-8111-111111111111';
  const USER = '22222222-2222-4222-8222-222222222222';
  const CLASS_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const CLASS_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  // classes/class_sections.class_teacher_id stores a STAFF id, not a user id
  // (staff-assignments.service.ts writes `class_teacher_id: data.staffId`), so
  // the guard resolves the caller's staff row first and compares that.
  const STAFF = '33333333-3333-4333-8333-333333333333';
  const RECORD_A = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const RECORD_B = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  const STUDENT_A = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  const STUDENT_B = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
  const DATE_A = new Date('2026-08-13T00:00:00.000Z');
  const DATE_B = new Date('2026-08-12T00:00:00.000Z');

  function statefulPrisma() {
    const records: AttendanceRecord[] = [
      {
        id: RECORD_A,
        tenant_id: TENANT,
        class_id: CLASS_A,
        organization_id: 'organization-1',
        date: new Date(DATE_A),
        status: 'draft',
        notes: 'CLASS-A-ORIGINAL-NOTES',
        updated_at: new Date('2026-08-13T08:00:00.000Z'),
      },
      {
        id: RECORD_B,
        tenant_id: TENANT,
        class_id: CLASS_B,
        organization_id: 'organization-1',
        date: new Date(DATE_B),
        status: 'approved',
        notes: 'CLASS-B-CLINICAL-NO',
        updated_at: new Date('2026-08-12T08:00:00.000Z'),
      },
    ];
    const entries: AttendanceEntry[] = [
      {
        attendance_record_id: RECORD_B,
        student_id: STUDENT_B,
        tenant_id: TENANT,
        status: 'present',
      },
    ];
    const classes = [
      { id: CLASS_A, tenant_id: TENANT, organization_id: 'organization-1' },
      { id: CLASS_B, tenant_id: TENANT, organization_id: 'organization-1' },
    ];

    const findRecord = (where: Record<string, unknown>) =>
      records.find((row) => {
        if (where.id !== undefined && row.id !== where.id) return false;
        if (
          where.tenant_id !== undefined &&
          row.tenant_id !== where.tenant_id
        ) {
          return false;
        }
        if (where.class_id !== undefined && row.class_id !== where.class_id) {
          return false;
        }
        if (
          typeof where.organization_id === 'string' &&
          row.organization_id !== where.organization_id
        ) {
          return false;
        }
        if (
          where.date instanceof Date &&
          row.date.getTime() !== where.date.getTime()
        ) {
          return false;
        }
        return true;
      });

    const attendanceRecords = {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const row = findRecord(where);
          return row ? { ...row } : null;
        },
      ),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const row = findRecord(where);
          if (!row) throw new Error('attendance record not found');
          Object.assign(row, data);
          return { ...row };
        },
      ),
      updateManyAndReturn: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const row = findRecord(where);
          if (!row) return [];
          Object.assign(row, data);
          return [{ ...row }];
        },
      ),
      create: jest.fn(),
    };
    const tx = staffedAt(
      {
        ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
        attendance_records: attendanceRecords,
        students: {
          findMany: jest.fn(async ({ where }: any) =>
            (where.id.in as string[]).map((id) => ({ id })),
          ),
        },
        class_sections: {
          findMany: jest.fn(async ({ where }: any) => {
            const section = {
              id: where.class_id === CLASS_A ? 'section-a' : 'section-b',
              class_teacher_id: where.class_id === CLASS_A ? STAFF : 'staff-b',
            };
            // INV-TRUTH-004 moved the ownership filter into SQL; model that
            // predicate so this stateful fake cannot invent a matching section.
            return !where.class_teacher_id ||
              section.class_teacher_id === where.class_teacher_id
              ? [section]
              : [];
          }),
        },
        class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
        // The caller IS staff in this tenant; ownership is then decided by
        // whether that staff id matches the class/section class_teacher_id.
        staff: { findFirst: jest.fn().mockResolvedValue({ id: STAFF }) },
        student_enrollments: {
          findMany: jest.fn(async ({ where }: any) =>
            (where.student_id.in as string[]).map((student_id) => ({
              student_id,
            })),
          ),
        },
        attendance_entries: {
          findMany: jest.fn(async ({ where }: any) =>
            entries
              .filter(
                (entry) =>
                  entry.attendance_record_id === where.attendance_record_id &&
                  entry.tenant_id === where.tenant_id,
              )
              .map((entry, index) => ({
                id: `entry-${index}`,
                student_id: entry.student_id,
              })),
          ),
          update: jest.fn(),
          createMany: jest.fn(async ({ data }: { data: AttendanceEntry[] }) => {
            entries.push(...data);
            return { count: data.length };
          }),
        },
        classes: {
          findFirst: jest.fn(async ({ where }: any) =>
            classes.find(
              (row) => row.id === where.id && row.tenant_id === where.tenant_id,
            ),
          ),
        },
      },
      'organization-1',
    );
    const prisma = {
      ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
      ...tx,
      user_roles: {
        findMany: jest.fn().mockResolvedValue([
          { role: 'teacher', organization_id: 'organization-1' },
          { role: 'admin', organization_id: null },
        ]),
      },
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
    } as unknown as PrismaService;

    return { prisma, records, entries, attendanceRecords };
  }

  const dto = (
    id: string,
    classId: string,
    date: Date,
    notes: string,
  ): SyncPushAttendanceDto =>
    ({
      id,
      class_id: classId,
      date: date.toISOString().slice(0, 10),
      status: 'submitted',
      notes,
      entries: [{ student_id: STUDENT_A, status: 'absent' }],
      _base_updated_at: '2026-08-13T08:00:00.000Z',
    }) as SyncPushAttendanceDto;

  it("rejects class A's substitution of class B's record id without changing either class", async () => {
    const db = statefulPrisma();

    await expect(
      upsertAttendance(
        db.prisma,
        { log: jest.fn() } as unknown as AuditService,
        dto(RECORD_B, CLASS_A, DATE_A, 'CLASS-A-ATTACK-NOTES'),
        USER,
        TENANT,
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(db.records).toHaveLength(2);
    expect(db.records[0]).toMatchObject({
      id: RECORD_A,
      class_id: CLASS_A,
      notes: 'CLASS-A-ORIGINAL-NOTES',
      status: 'draft',
    });
    expect(db.records[1]).toMatchObject({
      id: RECORD_B,
      class_id: CLASS_B,
      notes: 'CLASS-B-CLINICAL-NO',
      status: 'approved',
    });
    expect(db.entries).toEqual([
      expect.objectContaining({
        attendance_record_id: RECORD_B,
        student_id: STUDENT_B,
        status: 'present',
      }),
    ]);
  });

  it('rejects an id/class identity mismatch even for a tenant-wide attendance role', async () => {
    const db = statefulPrisma();

    // FR-002: the admin row no longer bypasses the assignment, so class B's
    // register is first refused by authorization (not assigned to class B).
    await expect(
      upsertAttendance(
        db.prisma,
        { log: jest.fn() } as never,
        dto(RECORD_B, CLASS_A, DATE_A, 'CLASS-A-ADMIN-ATTACK-NOTES'),
        USER,
        TENANT,
        ['admin'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    // Assigned to class B as well (a live subject assignment): the identity
    // mismatch itself is still refused, with both registers unchanged.
    jest
      .mocked(db.prisma.class_subjects.findFirst)
      .mockResolvedValue({ id: 'assignment-b' } as never);
    await expect(
      upsertAttendance(
        db.prisma,
        { log: jest.fn() } as never,
        dto(RECORD_B, CLASS_A, DATE_A, 'CLASS-A-ADMIN-ATTACK-NOTES'),
        USER,
        TENANT,
        ['admin'],
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: { server_id: RECORD_B, fields: ['class_id', 'date'] },
    });

    expect(db.records).toHaveLength(2);
    expect(db.records[0].notes).toBe('CLASS-A-ORIGINAL-NOTES');
    expect(db.records[1]).toMatchObject({
      class_id: CLASS_B,
      notes: 'CLASS-B-CLINICAL-NO',
      status: 'approved',
    });
    expect(db.entries).toHaveLength(1);
    expect(db.entries[0]).toMatchObject({
      attendance_record_id: RECORD_B,
      student_id: STUDENT_B,
    });
  });

  it("updates the caller's own class record and persists its roster content", async () => {
    const db = statefulPrisma();

    const result = await upsertAttendance(
      db.prisma,
      { log: jest.fn() } as unknown as AuditService,
      dto(RECORD_A, CLASS_A, DATE_A, 'CLASS-A-LEGITIMATE-NOTES'),
      USER,
      TENANT,
      ['teacher'],
    );

    expect(result).toMatchObject({ id: RECORD_A, created: false });
    expect(db.records).toHaveLength(2);
    expect(db.records[0]).toMatchObject({
      class_id: CLASS_A,
      notes: 'CLASS-A-LEGITIMATE-NOTES',
      status: 'submitted',
    });
    expect(db.records[1]).toMatchObject({
      class_id: CLASS_B,
      notes: 'CLASS-B-CLINICAL-NO',
      status: 'approved',
    });
    expect(db.entries).toHaveLength(2);
    expect(db.entries[1]).toMatchObject({
      attendance_record_id: RECORD_A,
      student_id: STUDENT_A,
      status: 'absent',
      tenant_id: TENANT,
    });
  });
});
