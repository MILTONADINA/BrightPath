import {
  correctedMarkShifts,
  effectiveGroups,
} from '../attendance/attendance-effective-mark.helper';
import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';
import { resolveTenantCalendarDateInput } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';
import { AttendanceReportQueryDto } from './dto/report-dataset-query.dto';
import { AttendanceReportResponseDto } from './dto/report-dataset-response.dto';
import { resolveAuthorizedReportSection } from './report-dataset-access.helper';

export const MAX_ATTENDANCE_REPORT_DAYS = 366;
const MS_PER_DAY = 86_400_000;

export async function attendanceReportCalendarWindow(
  prisma: PrismaService,
  tenantId: string,
  query: Pick<AttendanceReportQueryDto, 'startDate' | 'endDate'>,
): Promise<{ gte: Date; lte: Date }> {
  let start: Date;
  let end: Date;
  try {
    [start, end] = await Promise.all([
      resolveTenantCalendarDateInput(prisma, tenantId, query.startDate),
      resolveTenantCalendarDateInput(prisma, tenantId, query.endDate),
    ]);
  } catch (error) {
    if (error instanceof RangeError) {
      throw new BadRequestException(error.message);
    }
    throw error;
  }
  if (start > end) {
    throw new BadRequestException('startDate must be on or before endDate');
  }
  const days = Math.round((end.getTime() - start.getTime()) / MS_PER_DAY) + 1;
  if (days > MAX_ATTENDANCE_REPORT_DAYS) {
    throw new BadRequestException(
      `Attendance report window must not exceed ${MAX_ATTENDANCE_REPORT_DAYS} days`,
    );
  }
  return { gte: start, lte: end };
}

async function loadCompleteAttendanceRoster(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  classSectionId: string,
) {
  const enrollments = await prisma.student_enrollments.findMany({
    where: {
      tenant_id: tenantId,
      class_section_id: classSectionId,
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
      students: {
        tenant_id: tenantId,
        organization_id: organizationId,
        deleted_at: null,
      },
    },
    select: {
      id: true,
      student_id: true,
      students: {
        select: {
          id: true,
          tenant_id: true,
          profile_id: true,
          profiles: {
            select: { id: true, tenant_id: true, full_name: true },
          },
        },
      },
    },
    orderBy: { id: 'asc' },
    take: 200001,
  });
  if (enrollments.length >= 200001) {
    throw new PayloadTooLargeException(
      'Attendance report roster exceeded the 200,000-row materialisation ceiling; narrow the request',
    );
  }
  return enrollments;
}

async function loadCompleteAttendanceGroups(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  classId: string,
  classSectionId: string,
  date: { gte: Date; lte: Date },
) {
  const where = {
    tenant_id: tenantId,
    attendance_records: {
      tenant_id: tenantId,
      class_id: classId,
      date,
    },
    students: {
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
      student_enrollments: {
        some: {
          tenant_id: tenantId,
          class_section_id: classSectionId,
          status: { in: ENROLLED_STATUSES },
          deleted_at: null,
        },
      },
    },
  };
  const grouped = await prisma.attendance_entries.groupBy({
    by: ['student_id', 'status'],
    where,
    _count: { id: true },
    orderBy: [{ student_id: 'asc' }, { status: 'asc' }],
    take: 200001,
  });
  if (grouped.length >= 200001) {
    throw new PayloadTooLargeException(
      'Attendance report aggregates exceeded the 200,000-row materialisation ceiling; narrow the request',
    );
  }
  return effectiveGroups(
    grouped.map((row) => ({
      student_id: row.student_id,
      status: row.status,
      marks: row._count.id,
    })),
    await correctedMarkShifts(prisma, tenantId, where),
  );
}

export async function buildAttendanceReportDataset(
  prisma: PrismaService,
  context: AnalyticsAccessContext,
  query: AttendanceReportQueryDto,
): Promise<AttendanceReportResponseDto> {
  // Validate the complete calendar contract before constructing any database
  // query. An impossible or caller-widened range must never look like an empty
  // report and must not consume even the section-authorization read.
  const date = await attendanceReportCalendarWindow(
    prisma,
    context.tenantId,
    query,
  );
  const section = await resolveAuthorizedReportSection(
    prisma,
    context,
    query.classSectionId,
  );
  if (!section.classId) {
    throw new BadRequestException(
      'Attendance reporting requires a school class section',
    );
  }
  const enrollments = await loadCompleteAttendanceRoster(
    prisma,
    context.tenantId,
    section.organizationId,
    query.classSectionId,
  );
  const rosterWeight = materializedPageWeight(
    enrollments,
    (row) => 1 + (row.students.profiles ? 1 : 0),
  );
  assertMaterializationWithinLimit(0, rosterWeight, 'Attendance report roster');

  // One learner can have more than one term-level enrollment row. A class
  // headcount and per-student report must count the learner, not those rows.
  const roster = new Map<string, (typeof enrollments)[number]>();
  for (const enrollment of enrollments) {
    if (!roster.has(enrollment.student_id)) {
      roster.set(enrollment.student_id, enrollment);
    }
  }

  const grouped = await loadCompleteAttendanceGroups(
    prisma,
    context.tenantId,
    section.organizationId,
    section.classId,
    query.classSectionId,
    date,
  );
  assertMaterializationWithinLimit(
    rosterWeight,
    grouped.length,
    'Attendance report aggregates',
  );

  const counts = new Map<
    string,
    { total: number; present: number; absent: number; late: number }
  >();
  for (const row of grouped) {
    if (!row.student_id || !roster.has(row.student_id)) continue;
    const current = counts.get(row.student_id) ?? {
      total: 0,
      present: 0,
      absent: 0,
      late: 0,
    };
    const count = row.marks;
    current.total += count;
    if (row.status === 'present') current.present += count;
    if (row.status === 'absent') current.absent += count;
    if (row.status === 'late') current.late += count;
    counts.set(row.student_id, current);
  }

  const profileMap: Record<string, string> = {};
  const studentStats = [...roster.values()].map((enrollment) => {
    const profile = enrollment.students.profiles;
    if (
      profile?.tenant_id === context.tenantId &&
      profile.id === enrollment.students.profile_id &&
      profile.full_name != null
    ) {
      profileMap[profile.id] = profile.full_name;
    }
    const stat = counts.get(enrollment.student_id) ?? {
      total: 0,
      present: 0,
      absent: 0,
      late: 0,
    };
    return {
      studentId: enrollment.student_id,
      studentName:
        (enrollment.students.profile_id
          ? profileMap[enrollment.students.profile_id]
          : null) || 'N/A',
      totalDays: stat.total,
      present: stat.present,
      absent: stat.absent,
      late: stat.late,
      rate:
        stat.total > 0 ? ((stat.present / stat.total) * 100).toFixed(1) : '0.0',
    };
  });
  const totalRecords = studentStats.reduce(
    (sum, student) => sum + student.totalDays,
    0,
  );
  const presentCount = studentStats.reduce(
    (sum, student) => sum + student.present,
    0,
  );
  return {
    totalStudents: roster.size,
    totalRecords,
    presentCount,
    absentCount: studentStats.reduce((sum, student) => sum + student.absent, 0),
    lateCount: studentStats.reduce((sum, student) => sum + student.late, 0),
    attendanceRate:
      totalRecords > 0
        ? ((presentCount / totalRecords) * 100).toFixed(1)
        : '0.0',
    studentStats,
    profileMap,
  };
}
