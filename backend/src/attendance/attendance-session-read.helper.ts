import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  decodeCompoundListCursor,
  encodeCompoundListCursor,
  type ListCursorBinding,
} from '../common/bound-list-cursor.helper';
import { attendanceRecordReadWhere } from './attendance-read-scope.helper';
import { mapAttendanceSessionView } from './attendance-session-mapper';
import type { AttendanceSessionView } from './attendance-sessions.service';

/** Bounded session page: `meta.hasMore`/`nextCursor` make truncation explicit. */
export interface AttendanceSessionPage {
  data: AttendanceSessionView[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
}

async function markerNames(
  prisma: PrismaService,
  tenantId: string,
  ids: string[],
) {
  if (!ids.length) return new Map<string, string | null>();
  const profiles = await prisma.profiles.findMany({
    // prisma-scan-allow-unbounded: ids are deduplicated from the <=100 capped
    // session records (or the one direct session) already authorized above.
    where: { id: { in: ids }, tenant_id: tenantId },
    select: { id: true, full_name: true },
  });
  return new Map(profiles.map((profile) => [profile.id, profile.full_name]));
}

export async function listAttendanceSessions(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  limit: number,
  roles: string[],
  after?: string,
): Promise<AttendanceSessionPage> {
  const take = Math.min(Math.max(limit, 1), 100);
  const where = await attendanceRecordReadWhere(
    prisma,
    tenantId,
    userId,
    roles,
  );
  const binding: ListCursorBinding & { keyKind: 'date-id' } = {
    endpoint: 'GET /attendance/sessions',
    keyKind: 'date-id',
    tenantId,
    schoolIds: null,
    filter: { where, userId, order: 'date:desc,id:desc' },
  };
  const cursor = decodeCompoundListCursor(after, binding);
  // `date` is @db.Date: the day is exact at UTC midnight, so Prisma can seek it.
  const seek = cursor
    ? {
        OR: [
          { date: { lt: utcDay(cursor.sort) } },
          { date: utcDay(cursor.sort), id: { lt: cursor.id } },
        ],
      }
    : {};
  const [records, total] = await Promise.all([
    prisma.attendance_records.findMany({
      where: cursor ? { AND: [where, seek] } : where,
      // One extra row proves whether another page exists.
      take: take + 1,
      // Newest business date first; id breaks ties (many classes share a date).
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      include: {
        classes: { select: { id: true, name: true } },
        attendance_entries: { select: { status: true } },
      },
    }),
    prisma.attendance_records.count({ where }),
  ]);
  const hasMore = records.length > take;
  const data = records.slice(0, take);
  const last = data.at(-1);
  const names = await markerNames(prisma, tenantId, [
    ...new Set(data.map((record) => record.marked_by)),
  ]);
  return {
    data: data.map((record) =>
      mapAttendanceSessionView(
        record,
        record.classes,
        names.get(record.marked_by) ?? null,
      ),
    ),
    meta: {
      total,
      limit: take,
      hasMore,
      nextCursor:
        hasMore && last
          ? encodeCompoundListCursor(
              { sort: last.date.toISOString().slice(0, 10), id: last.id },
              binding,
            )
          : null,
    },
  };
}

function utcDay(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

export async function getAttendanceSession(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  sessionId: string,
  roles: string[],
): Promise<AttendanceSessionView> {
  const record = await prisma.attendance_records.findFirst({
    where: {
      id: sessionId,
      ...(await attendanceRecordReadWhere(prisma, tenantId, userId, roles)),
    },
    include: {
      classes: { select: { id: true, name: true } },
      attendance_entries: { select: { status: true } },
    },
  });
  if (!record) throw new NotFoundException('Attendance session not found');
  const names = await markerNames(prisma, tenantId, [record.marked_by]);
  return mapAttendanceSessionView(
    record,
    record.classes,
    names.get(record.marked_by) ?? null,
  );
}
