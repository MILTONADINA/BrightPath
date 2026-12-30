import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { SyncPushAttendanceDto } from './dto/sync-push-attendance.dto';
import { upsertAttendance } from './sync-upsert.runners';
import {
  atTimestampVersion,
  timestampMatchesVersion,
} from '../common/timestamp-version';
import {
  capturingTeacher,
  ORGANIZATION_1_TEACHER_CAPTURE,
} from '../attendance/attendance-capture-grant.spec-helper';

describe('offline attendance version replay', () => {
  const TENANT = '11111111-1111-4111-8111-111111111111';
  const USER = '22222222-2222-4222-8222-222222222222';
  const CLASS = '33333333-3333-4333-8333-333333333333';
  const RECORD = '44444444-4444-4444-8444-444444444444';
  const STUDENT = '55555555-5555-4555-8555-555555555555';
  const DATE = new Date('2026-08-24T00:00:00.000Z');
  const BASE = new Date('2026-08-24T07:00:00.000Z');
  const CONCURRENT = new Date('2026-08-24T08:00:00.000Z');

  function replay(overrides: Partial<SyncPushAttendanceDto> = {}) {
    return {
      id: RECORD,
      class_id: CLASS,
      date: '2026-08-24',
      status: 'submitted',
      _base_updated_at: BASE.toISOString(),
      entries: [{ student_id: STUDENT, status: 'absent' }],
      ...overrides,
    } as SyncPushAttendanceDto;
  }

  function statefulPrisma(interleaveBeforeCas = false) {
    const record = {
      id: RECORD,
      tenant_id: TENANT,
      class_id: CLASS,
      organization_id: 'organization-1',
      date: new Date(DATE),
      status: 'draft',
      notes: null,
      updated_at: new Date(BASE),
    };
    const entry = {
      id: 'entry-1',
      attendance_record_id: RECORD,
      student_id: STUDENT,
      tenant_id: TENANT,
      status: 'present',
      notes: null,
      updated_at: new Date(BASE),
    };
    const snapshot = () => ({
      ...record,
      attendance_entries: [{ ...entry }],
    });
    const attendanceRecords = {
      findFirst: jest.fn(async ({ where }: any) => {
        if (where.id && where.id !== record.id) return null;
        if (where.tenant_id !== record.tenant_id) return null;
        if (where.class_id && where.class_id !== record.class_id) return null;
        if (
          where.organization_id &&
          where.organization_id !== record.organization_id
        ) {
          return null;
        }
        if (where.date && where.date.getTime() !== record.date.getTime()) {
          return null;
        }
        return snapshot();
      }),
      updateManyAndReturn: jest.fn(async ({ where, data }: any) => {
        if (interleaveBeforeCas) {
          record.updated_at = new Date(CONCURRENT);
          entry.status = 'late';
          entry.notes = 'writer B';
          entry.updated_at = new Date(CONCURRENT);
          interleaveBeforeCas = false;
        }
        const matches =
          where.id === record.id &&
          where.tenant_id === record.tenant_id &&
          where.class_id === record.class_id &&
          where.organization_id === record.organization_id &&
          where.date.getTime() === record.date.getTime() &&
          (where.updated_at === undefined ||
            timestampMatchesVersion(record.updated_at, where.updated_at));
        if (!matches) return [];
        Object.assign(record, data);
        return [{ ...record }];
      }),
      create: jest.fn(),
    };
    const tx = {
      ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
      attendance_records: attendanceRecords,
      attendance_entries: {
        findMany: jest.fn(async () => [
          { id: entry.id, student_id: entry.student_id },
        ]),
        update: jest.fn(async ({ data }: any) => {
          Object.assign(entry, data);
          return { ...entry };
        }),
        createMany: jest.fn(),
      },
      students: {
        findMany: jest.fn(async () => [{ id: STUDENT }]),
      },
      student_enrollments: {
        findMany: jest.fn(async () => [{ student_id: STUDENT }]),
      },
    };
    const prisma = {
      ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
      ...tx,
      classes: {
        findFirst: jest.fn(async () => ({
          id: CLASS,
          class_teacher_id: null,
          organization_id: 'organization-1',
        })),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      $transaction: jest.fn(async (callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
    } as unknown as PrismaService;
    return { prisma, record, entry, attendanceRecords };
  }

  it('preserves writer B when it lands between writer A read and CAS', async () => {
    const db = statefulPrisma(true);

    await expect(
      upsertAttendance(
        db.prisma,
        { log: jest.fn() } as unknown as AuditService,
        replay(),
        USER,
        TENANT,
        ['admin'],
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: {
        server_record: expect.objectContaining({
          updated_at: CONCURRENT,
          attendance_entries: [
            expect.objectContaining({ status: 'late', notes: 'writer B' }),
          ],
        }),
      },
    });

    expect(db.entry).toMatchObject({ status: 'late', notes: 'writer B' });
    expect(db.attendanceRecords.updateManyAndReturn).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          updated_at: atTimestampVersion(BASE),
        }),
      }),
    );
  });

  it('rejects an existing-register replay that omits its base version', async () => {
    const db = statefulPrisma();

    await expect(
      upsertAttendance(
        db.prisma,
        { log: jest.fn() } as unknown as AuditService,
        replay({ _base_updated_at: undefined }),
        USER,
        TENANT,
        ['admin'],
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });

    expect(db.attendanceRecords.updateManyAndReturn).not.toHaveBeenCalled();
    expect(db.entry.status).toBe('present');
  });

  it('turns a concurrent class/day create winner into a retained conflict', async () => {
    const winner = {
      id: RECORD,
      tenant_id: TENANT,
      class_id: CLASS,
      date: DATE,
      status: 'submitted',
      notes: 'winner',
      updated_at: CONCURRENT,
      attendance_entries: [{ student_id: STUDENT, status: 'present' }],
    };
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    const create = jest.fn().mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique class/day', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const tx = {
      ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
      attendance_records: { findFirst, create },
    };
    const prisma = {
      ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
      attendance_records: { findFirst },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          id: CLASS,
          class_teacher_id: null,
          organization_id: 'organization-1',
        }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      $transaction: jest.fn(async (callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
    } as unknown as PrismaService;

    await expect(
      upsertAttendance(
        prisma,
        { log: jest.fn() } as unknown as AuditService,
        replay({
          id: '66666666-6666-4666-8666-666666666666',
          _base_updated_at: undefined,
        }),
        USER,
        TENANT,
        ['admin'],
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: { server_id: RECORD, server_record: expect.any(Object) },
    });

    expect(create).toHaveBeenCalledTimes(1);
  });
});
