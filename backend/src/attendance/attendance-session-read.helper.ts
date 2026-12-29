import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import { attendanceRecordReadWhere } from './attendance-read-scope.helper';
import { mapAttendanceSessionView } from './attendance-session-mapper';
import type { AttendanceSessionView } from './attendance-sessions.service';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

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
  const [records, total] = await Promise.all([
    prisma.attendance_records.findMany({
      where,
      // One extra row proves whether another page exists.
      take: take + 1,
      // Newest first; id breaks ties so the cursor order is total.
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      ...callerCursorArgs(after),
      include: {
        classes: { select: { id: true, name: true } },
        attendance_entries: { select: { status: true } },
      },
    }),
    prisma.attendance_records.count({ where }),
  ]);
  const page = toIdCursorPage(records, take, total);
  const names = await markerNames(prisma, tenantId, [
    ...new Set(page.data.map((record) => record.marked_by)),
  ]);
  return {
    ...page,
    data: page.data.map((record) =>
      mapAttendanceSessionView(
        record,
        record.classes,
        names.get(record.marked_by) ?? null,
      ),
    ),
  };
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
