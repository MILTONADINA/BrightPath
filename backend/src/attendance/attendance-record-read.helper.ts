import { attendanceRecordOrganizationWhere } from './attendance-organization-scope.helper';
import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ATTENDANCE_ENTRIES_INCLUDE,
  ATTENDANCE_LIST_INCLUDE,
} from './attendance-entries-include';
import {
  attendanceRecordReadWhere,
  requireAttendanceStudentReadableOrganization,
} from './attendance-read-scope.helper';

async function tenantFor(prisma: PrismaService, userId: string) {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) {
    throw new ForbiddenException('User not found or no tenant associated');
  }
  return user.tenant_id;
}

export async function findAttendanceRecords(
  prisma: PrismaService,
  userId: string,
  options: {
    classId?: string;
    date?: Date;
    startDate?: Date;
    endDate?: Date;
    page: number;
    limit: number;
    roles: string[];
  },
) {
  const tenantId = await tenantFor(prisma, userId);
  const where = await attendanceRecordReadWhere(
    prisma,
    tenantId,
    userId,
    options.roles,
  );
  if (options.classId) where.class_id = options.classId;
  if (options.date) where.date = options.date;
  else if (options.startDate || options.endDate) {
    where.date = {
      ...(options.startDate ? { gte: options.startDate } : {}),
      ...(options.endDate ? { lte: options.endDate } : {}),
    };
  }
  const take = Math.min(options.limit, 100);
  const skip = (options.page - 1) * take;
  const [data, total] = await Promise.all([
    prisma.attendance_records.findMany({
      where,
      take,
      skip,
      include: ATTENDANCE_LIST_INCLUDE,
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
    }),
    prisma.attendance_records.count({ where }),
  ]);
  return {
    data,
    meta: {
      total,
      page: options.page,
      limit: take,
      hasMore: options.page * take < total,
    },
  };
}

export async function findStudentAttendanceRecords(
  prisma: PrismaService,
  userId: string,
  studentId: string,
  options: {
    fromDate?: Date;
    toDate?: Date;
    page: number;
    limit: number;
    roles: string[];
    /** FR-018.a: a relationship admitted the read, for this school only. */
    onlySchool?: string;
  },
) {
  const tenantId = await tenantFor(prisma, userId);
  const endUserOnly =
    options.roles.length > 0 &&
    options.roles.every((role) => role === 'parent' || role === 'student');
  // INV-TENANCY-013: a staff caller's learner resolves only inside its
  // schools (one 404 otherwise); ParentChildGuard decided a learner role.
  if (!endUserOnly) {
    await requireAttendanceStudentReadableOrganization(
      prisma,
      tenantId,
      userId,
      studentId,
      options.roles,
    );
  }
  const records: Prisma.attendance_recordsWhereInput = endUserOnly
    ? {
        tenant_id: tenantId,
        ...(options.onlySchool
          ? attendanceRecordOrganizationWhere(options.onlySchool)
          : {}),
      }
    : await attendanceRecordReadWhere(prisma, tenantId, userId, options.roles);
  if (options.fromDate || options.toDate) {
    records.date = {
      ...(options.fromDate ? { gte: options.fromDate } : {}),
      ...(options.toDate ? { lte: options.toDate } : {}),
    };
  }
  const where = { student_id: studentId, attendance_records: records };
  const page = Math.max(options.page, 1);
  const take = Math.min(Math.max(options.limit, 1), 100);
  const [entries, total] = await Promise.all([
    prisma.attendance_entries.findMany({
      where,
      take,
      skip: (page - 1) * take,
      select: {
        id: true,
        status: true,
        attendance_records: { select: { date: true } },
      },
      orderBy: [{ attendance_records: { date: 'desc' } }, { id: 'desc' }],
    }),
    prisma.attendance_entries.count({ where }),
  ]);
  return {
    data: entries.map((entry) => ({
      status: entry.status,
      date: entry.attendance_records.date.toISOString().slice(0, 10),
    })),
    meta: { total, page, limit: take, hasMore: page * take < total },
  };
}

export async function findAttendanceRecord(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  userId: string,
  roles: string[],
) {
  const scope = userId
    ? await attendanceRecordReadWhere(prisma, tenantId, userId, roles)
    : { tenant_id: tenantId };
  return prisma.attendance_records.findFirst({
    where: { id, ...scope },
    include: { attendance_entries: ATTENDANCE_ENTRIES_INCLUDE },
  });
}
