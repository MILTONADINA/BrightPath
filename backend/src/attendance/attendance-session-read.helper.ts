import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { attendanceRecordReadWhere } from './attendance-read-scope.helper';
import { mapAttendanceSessionView } from './attendance-session-mapper';
import type { AttendanceSessionView } from './attendance-sessions.service';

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
): Promise<AttendanceSessionView[]> {
  const records = await prisma.attendance_records.findMany({
    where: await attendanceRecordReadWhere(prisma, tenantId, userId, roles),
    take: Math.min(Math.max(limit, 1), 100),
    orderBy: { date: 'desc' },
    include: {
      classes: { select: { id: true, name: true } },
      attendance_entries: { select: { status: true } },
    },
  });
  const names = await markerNames(prisma, tenantId, [
    ...new Set(records.map((record) => record.marked_by)),
  ]);
  return records.map((record) =>
    mapAttendanceSessionView(
      record,
      record.classes,
      names.get(record.marked_by) ?? null,
    ),
  );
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
