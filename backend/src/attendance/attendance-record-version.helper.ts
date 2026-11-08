import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { toTimeOfDay } from '../common/time-of-day.helper';
import { assertParentRegistersNotApproved } from './attendance-approved-register-guard';
import { atTimestampVersion } from '../common/timestamp-version';

/**
 * Advance the version of every attendance aggregate whose entries changed.
 * The old updated_at participates in each UPDATE predicate, so two writers
 * cannot both commit entry snapshots based on the same aggregate version.
 */
export async function advanceAttendanceRecordVersions(
  tx: Prisma.TransactionClient,
  recordIds: string[],
  tenantId: string,
): Promise<void> {
  const ids = [...new Set(recordIds)];
  if (ids.length === 0) return;

  const records = await tx.attendance_records.findMany({
    where: { id: { in: ids }, tenant_id: tenantId },
    select: { id: true, updated_at: true },
    take: ids.length,
  });
  if (records.length !== ids.length) {
    throw new ConflictException('Attendance register changed concurrently');
  }

  const now = Date.now();
  const changed = await Promise.all(
    records.map((record) =>
      tx.attendance_records.updateMany({
        where: {
          id: record.id,
          tenant_id: tenantId,
          updated_at: atTimestampVersion(record.updated_at),
        },
        data: {
          updated_at: new Date(Math.max(now, record.updated_at.getTime() + 1)),
        },
      }),
    ),
  );
  if (changed.some((result) => result.count !== 1)) {
    throw new ConflictException('Attendance register changed concurrently');
  }
}

/** Upsert one entry and advance its parent aggregate in the same transaction. */
export async function upsertSingleAttendanceEntryWithVersion(
  tx: Prisma.TransactionClient,
  data: Prisma.attendance_entriesUncheckedCreateInput,
  tenantId: string,
) {
  await assertParentRegistersNotApproved(
    tx,
    [data.attendance_record_id],
    tenantId,
  );
  const saved = await tx.attendance_entries.upsert({
    where: {
      attendance_record_id_student_id: {
        attendance_record_id: data.attendance_record_id,
        student_id: data.student_id,
      },
      tenant_id: tenantId,
    },
    create: {
      ...data,
      tenant_id: tenantId,
      arrival_time: toTimeOfDay(data.arrival_time),
    },
    update: {
      status: data.status,
      notes: data.notes,
      arrival_time: toTimeOfDay(data.arrival_time),
    },
  });
  await advanceAttendanceRecordVersions(
    tx,
    [data.attendance_record_id],
    tenantId,
  );
  return saved;
}
