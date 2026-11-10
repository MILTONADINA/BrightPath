import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import { readListSnapshot, scopeDigest } from '../common/list-snapshot.helper';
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
    cohort_total: number;
    page_count: number;
    completeness: 'SNAPSHOT';
    as_of: string;
    scope_digest: string;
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
  // US-52.1 / FR-001 / FR-002: the page and the cohort count share one snapshot
  // under the same attendance scope predicate.
  const { value, as_of } = await readListSnapshot(prisma, async (tx) => {
    const [records, count] = await Promise.all([
      tx.attendance_records.findMany({
        where,
        // One extra row proves whether another page exists.
        take: take + 1,
        // Newest first; id breaks ties so the cursor order is total.
        orderBy: [{ date: 'desc' }, { id: 'desc' }],
        ...(after ? { cursor: { id: after }, skip: 1 } : {}),
        include: {
          classes: { select: { id: true, name: true } },
          attendance_entries: { select: { status: true } },
        },
      }),
      tx.attendance_records.count({ where }),
    ]);
    return { records, count };
  });
  const page = toIdCursorPage(value.records, take, value.count);
  const names = await markerNames(prisma, tenantId, [
    ...new Set(page.data.map((record) => record.marked_by)),
  ]);
  return {
    ...page,
    meta: {
      ...page.meta,
      cohort_total: value.count,
      page_count: page.data.length,
      completeness: 'SNAPSHOT',
      as_of,
      scope_digest: scopeDigest({ where }),
    },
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
