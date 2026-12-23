import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import * as materialization from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';
import {
  attendanceReportCalendarWindow,
  buildAttendanceReportDataset,
} from './attendance-report-dataset.helper';

const TENANT = '00000000-0000-4000-8000-000000000001';
const SCHOOL = '00000000-0000-4000-8000-000000000002';
const context: AnalyticsAccessContext = {
  tenantId: TENANT,
  userId: 'user-1',
  authorizedRoleRows: [{ role: 'principal', organization_id: SCHOOL }],
  organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
};
const query = {
  classSectionId: '00000000-0000-4000-8000-000000000003',
  startDate: '2026-08-01',
  endDate: '2026-08-14',
};
const QUERY_SENTINEL_ROWS = 200_001;

function section() {
  return {
    class_id: '00000000-0000-4000-8000-000000000004',
    program_id: null,
    classes: { tenant_id: TENANT, organization_id: SCHOOL },
    programs: null,
  };
}

function enrollment(
  id: string,
  studentId: string,
  profile?: { id: string; tenant_id: string; full_name: string | null } | null,
) {
  return {
    id,
    student_id: studentId,
    students: {
      id: studentId,
      tenant_id: TENANT,
      profile_id: profile?.id ?? null,
      profiles: profile ?? null,
    },
  };
}

function prismaWith(
  enrollments: ReturnType<typeof enrollment>[],
  grouped: Array<{
    student_id: string;
    status: string;
    _count: { id: number };
  }>,
) {
  return {
    class_sections: { findFirst: jest.fn().mockResolvedValue(section()) },
    student_enrollments: { findMany: jest.fn().mockResolvedValue(enrollments) },
    attendance_entries: {
      findMany: jest.fn().mockResolvedValue([]),
      groupBy: jest.fn().mockResolvedValue(grouped),
    },
  };
}

describe('attendance report dataset', () => {
  afterEach(() => jest.restoreAllMocks());

  it('deduplicates the roster and returns exact per-student/class totals', async () => {
    const studentA = '00000000-0000-4000-8000-00000000000a';
    const studentB = '00000000-0000-4000-8000-00000000000b';
    const profileA = '00000000-0000-4000-8000-00000000000c';
    const profileB = '00000000-0000-4000-8000-00000000000d';
    const prisma = prismaWith(
      [
        enrollment('enrollment-1', studentA, {
          id: profileA,
          tenant_id: TENANT,
          full_name: 'Amina Tagged',
        }),
        enrollment('enrollment-2-duplicate', studentA, {
          id: profileA,
          tenant_id: TENANT,
          full_name: 'Amina Tagged',
        }),
        enrollment('enrollment-3', studentB, {
          id: profileB,
          tenant_id: 'other-tenant',
          full_name: 'Must Not Leak',
        }),
      ],
      [
        { student_id: studentA, status: 'present', _count: { id: 2 } },
        { student_id: studentA, status: 'absent', _count: { id: 1 } },
        { student_id: studentA, status: 'late', _count: { id: 1 } },
        { student_id: studentA, status: 'excused', _count: { id: 1 } },
        { student_id: studentB, status: 'absent', _count: { id: 2 } },
        { student_id: 'not-on-roster', status: 'present', _count: { id: 50 } },
      ],
    );

    const result = await buildAttendanceReportDataset(
      prisma as unknown as PrismaService,
      context,
      query,
    );

    expect(result).toEqual({
      totalStudents: 2,
      totalRecords: 7,
      presentCount: 2,
      absentCount: 3,
      lateCount: 1,
      attendanceRate: '28.6',
      studentStats: [
        {
          studentId: studentA,
          studentName: 'Amina Tagged',
          totalDays: 5,
          present: 2,
          absent: 1,
          late: 1,
          rate: '40.0',
        },
        {
          studentId: studentB,
          studentName: 'N/A',
          totalDays: 2,
          present: 0,
          absent: 2,
          late: 0,
          rate: '0.0',
        },
      ],
      profileMap: { [profileA]: 'Amina Tagged' },
    });
    expect(prisma.student_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          class_section_id: query.classSectionId,
          status: { in: ['active', 'enrolled'] },
          students: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: SCHOOL,
          }),
        }),
        take: QUERY_SENTINEL_ROWS,
      }),
    );
    expect(prisma.attendance_entries.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          attendance_records: expect.objectContaining({
            tenant_id: TENANT,
            class_id: section().class_id,
            date: {
              gte: new Date('2026-08-01T00:00:00.000Z'),
              lte: new Date('2026-08-14T00:00:00.000Z'),
            },
          }),
        }),
      }),
    );
  });

  it('preserves a verified-empty roster as an exact zero report', async () => {
    const prisma = prismaWith([], []);
    await expect(
      buildAttendanceReportDataset(
        prisma as unknown as PrismaService,
        context,
        query,
      ),
    ).resolves.toEqual({
      totalStudents: 0,
      totalRecords: 0,
      presentCount: 0,
      absentCount: 0,
      lateCount: 0,
      attendanceRate: '0.0',
      studentStats: [],
      profileMap: {},
    });
  });

  it.each([
    ['impossible', '2026-02-30', '2026-03-01'],
    ['reversed', '2026-08-14', '2026-08-01'],
    ['over-wide', '2025-01-01', '2026-01-02'],
  ])(
    'rejects an %s range before any report query',
    async (_case, startDate, endDate) => {
      const prisma = prismaWith([], []);
      await expect(
        buildAttendanceReportDataset(
          prisma as unknown as PrismaService,
          context,
          { ...query, startDate, endDate },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.class_sections.findFirst).not.toHaveBeenCalled();
      expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    },
  );

  it('rejects a program-only section because attendance records belong to classes', async () => {
    const prisma = prismaWith([], []);
    prisma.class_sections.findFirst.mockResolvedValue({
      class_id: null,
      program_id: 'program-1',
      classes: null,
      programs: { tenant_id: TENANT, organization_id: SCHOOL },
    });
    await expect(
      buildAttendanceReportDataset(
        prisma as unknown as PrismaService,
        context,
        query,
      ),
    ).rejects.toThrow(/requires a school class section/i);
    expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
  });

  it('propagates the shared materialization refusal without publishing data', async () => {
    const prisma = prismaWith(
      [enrollment('enrollment-1', 'student-1', null)],
      [],
    );
    jest
      .spyOn(materialization, 'assertMaterializationWithinLimit')
      .mockImplementationOnce(() => {
        throw new PayloadTooLargeException('tagged materialization refusal');
      });
    await expect(
      buildAttendanceReportDataset(
        prisma as unknown as PrismaService,
        context,
        query,
      ),
    ).rejects.toThrow('tagged materialization refusal');
    expect(prisma.attendance_entries.groupBy).not.toHaveBeenCalled();
  });

  it('refuses a roster query that reaches its sentinel row', async () => {
    const prisma = prismaWith([], []);
    prisma.student_enrollments.findMany.mockResolvedValue({
      length: QUERY_SENTINEL_ROWS,
    } as never);
    await expect(
      buildAttendanceReportDataset(
        prisma as unknown as PrismaService,
        context,
        query,
      ),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(prisma.attendance_entries.groupBy).not.toHaveBeenCalled();
  });

  it('refuses an aggregate query that reaches its sentinel row', async () => {
    const prisma = prismaWith([], []);
    prisma.attendance_entries.groupBy.mockResolvedValue({
      length: QUERY_SENTINEL_ROWS,
    } as never);
    await expect(
      buildAttendanceReportDataset(
        prisma as unknown as PrismaService,
        context,
        query,
      ),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
  });

  it('rethrows unexpected calendar-helper failures instead of fabricating 400', async () => {
    const prisma = {} as PrismaService;
    const rejected = Promise.reject(new Error('tagged calendar dependency'));
    jest
      .spyOn(Promise, 'all')
      .mockReturnValueOnce(rejected as Promise<[Date, Date]>);
    await expect(
      attendanceReportCalendarWindow(prisma, TENANT, query),
    ).rejects.toThrow('tagged calendar dependency');
  });
});
