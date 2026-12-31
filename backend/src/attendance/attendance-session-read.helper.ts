import { NotFoundException } from '@nestjs/common';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import { attendanceRecordReadWhere } from './attendance-read-scope.helper';
import {
  REGISTER_CORRECTIONS,
  selectMarks,
} from './attendance-effective-mark.helper';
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

/** Markers' profile full_name, once for a batch of records. */
export async function markerNames(
  prisma: PrismaService,
  tenantId: string,
  ids: string[],
) {
  if (!ids.length) return new Map<string, string | null>();
  const profiles = await prisma.profiles.findMany({
    // prisma-scan-allow-unbounded: ids come from the <=100 capped session
    // records (or the one session) the caller has already authorized.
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
    requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
      prisma.attendance_records.findMany({
        where,
        // One extra row proves whether another page exists.
        take: take + 1,
        // Newest first; id breaks ties so the cursor order is total.
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        ...callerCursorArgs(after),
        include: {
          classes: { select: { id: true, name: true } },
          attendance_entries: selectMarks(tenantId),
        },
      }),
    ),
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
  const where = {
    id: sessionId,
    ...(await attendanceRecordReadWhere(prisma, tenantId, userId, roles)),
  };
  const record = await requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
    prisma.attendance_records.findFirst({
      where,
      include: {
        classes: { select: { id: true, name: true } },
        attendance_entries: selectMarks(tenantId),
      },
    }),
  );
  if (!record) throw new NotFoundException('Attendance session not found');
  const names = await markerNames(prisma, tenantId, [record.marked_by]);
  return mapAttendanceSessionView(
    record,
    record.classes,
    names.get(record.marked_by) ?? null,
  );
}
