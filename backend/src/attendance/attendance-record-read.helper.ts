import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ATTENDANCE_ENTRIES_INCLUDE,
  ATTENDANCE_LIST_INCLUDE,
} from './attendance-entries-include';
import { attendanceRecordReadWhere } from './attendance-read-scope.helper';
import {
  cohortListMeta,
  readListSnapshot,
} from '../common/list-snapshot.helper';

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
  // US-52.1 / FR-002: rows and cohort count share one REPEATABLE READ snapshot.
  const snapshot = await readListSnapshot(prisma, async (tx) => {
    const [rows, count] = await Promise.all([
      tx.attendance_records.findMany({
        where,
        take,
        skip,
        include: ATTENDANCE_LIST_INCLUDE,
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
      }),
      tx.attendance_records.count({ where }),
    ]);
    return { rows, count };
  });
  const { rows: data, count: total } = snapshot.value;
  return {
    data,
    meta: cohortListMeta({
      page: options.page,
      limit: take,
      cohortTotal: total,
      pageCount: data.length,
      asOf: snapshot.as_of,
      scope: {
        tenant_id: tenantId,
        class_id: options.classId ?? null,
        date: options.date?.toISOString() ?? null,
        startDate: options.startDate?.toISOString() ?? null,
        endDate: options.endDate?.toISOString() ?? null,
        roles: [...options.roles].sort(),
      },
    }),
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
  },
) {
  const tenantId = await tenantFor(prisma, userId);
  const endUserOnly =
    options.roles.length > 0 &&
    options.roles.every((role) => role === 'parent' || role === 'student');
  const records: Prisma.attendance_recordsWhereInput = endUserOnly
    ? { tenant_id: tenantId }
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
  // US-52.1 / FR-001 / FR-002: the page and the cohort count share one snapshot
  // under the same student and attendance-scope predicate.
  const { value, as_of } = await readListSnapshot(prisma, async (tx) => {
    const [entries, count] = await Promise.all([
      tx.attendance_entries.findMany({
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
      tx.attendance_entries.count({ where }),
    ]);
    return { entries, count };
  });
  return {
    data: value.entries.map((entry) => ({
      status: entry.status,
      date: entry.attendance_records.date.toISOString().slice(0, 10),
    })),
    meta: cohortListMeta({
      page,
      limit: take,
      cohortTotal: value.count,
      pageCount: value.entries.length,
      asOf: as_of,
      scope: { where },
    }),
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
