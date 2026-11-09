import { Prisma } from '@prisma/client';
import { toTimeOfDay } from '../common/time-of-day.helper';
import { advanceAttendanceRecordVersions } from './attendance-record-version.helper';
import { assertParentRegistersNotApproved } from './attendance-approved-register-guard';

/** Upsert a complete entry batch on the caller-owned transaction client. */
export async function upsertAttendanceEntriesInTransaction(
  tx: Prisma.TransactionClient,
  data: Prisma.attendance_entriesUncheckedCreateInput[],
  tenantId: string,
) {
  if (data.length === 0) return [];
  const studentIds = data.map((entry) => entry.student_id);
  const recordIds = [
    ...new Set(data.map((entry) => entry.attendance_record_id)),
  ];
  // Refuse before any entry write: every distinct parent register is checked.
  await assertParentRegistersNotApproved(tx, recordIds, tenantId);
  const existingEntries = await tx.attendance_entries.findMany({
    where: {
      attendance_record_id: { in: recordIds },
      student_id: { in: studentIds },
      tenant_id: tenantId,
    },
    take: 500,
  });
  const existingMap = new Map(
    existingEntries.map((entry) => [
      `${entry.attendance_record_id}|${entry.student_id}`,
      entry,
    ]),
  );
  const toUpdate: {
    id: string;
    status: string | undefined;
    notes: string | undefined | null;
    arrival_time: unknown;
  }[] = [];
  const toCreate: Prisma.attendance_entriesUncheckedCreateInput[] = [];
  for (const entry of data) {
    const key = `${entry.attendance_record_id}|${entry.student_id}`;
    const existing = existingMap.get(key);
    if (existing) {
      toUpdate.push({
        id: existing.id,
        status: entry.status,
        notes: entry.notes,
        arrival_time: entry.arrival_time,
      });
    } else {
      toCreate.push({
        ...entry,
        tenant_id: tenantId,
        arrival_time: toTimeOfDay(entry.arrival_time),
      });
    }
  }
  const updated = await Promise.all(
    toUpdate.map((entry) =>
      tx.attendance_entries.update({
        where: { id: entry.id, tenant_id: tenantId },
        data: {
          status: entry.status,
          notes: entry.notes as string | undefined,
          arrival_time: toTimeOfDay(entry.arrival_time),
        },
      }),
    ),
  );
  const upserted = await Promise.all(
    toCreate.map((entry) =>
      tx.attendance_entries.upsert({
        where: {
          attendance_record_id_student_id: {
            attendance_record_id: entry.attendance_record_id,
            student_id: entry.student_id,
          },
          tenant_id: tenantId,
        },
        create: entry,
        update: {
          status: entry.status,
          notes: entry.notes as string | undefined,
          arrival_time: toTimeOfDay(entry.arrival_time),
        },
      }),
    ),
  );
  await advanceAttendanceRecordVersions(tx, recordIds, tenantId);
  // Every requested pair is returned by its own write. A follow-up read over
  // the record x student cross product is capped and can omit requested rows.
  return [...updated, ...upserted];
}
