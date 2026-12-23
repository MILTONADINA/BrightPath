import { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { toTimeOfDay } from '../common/time-of-day.helper';
import {
  effectiveEntry,
  latestCorrection,
  REGISTER_CORRECTIONS,
  writesStoredMark,
  writtenEntry,
} from './attendance-effective-mark.helper';
import { advanceAttendanceRecordVersions } from './attendance-record-version.helper';
import { assertParentRegistersNotApproved } from './attendance-approved-register-guard';
import { distinctLeaves, leafFor } from './attendance-leaf-scope.helper';
import {
  planEntryCorrections,
  recordEntryCorrections,
  withoutCorrectionReason,
  type AttendanceEntryInput,
} from './attendance-entry-correction.helper';

/**
 * Upsert a complete entry batch on the caller-owned transaction client.
 * FR-016: `organizationId` is the school leaf the caller already resolved (the
 * mark path); without it each register's own resolved leaf is used.
 */
export async function upsertAttendanceEntriesInTransaction(
  tx: Prisma.TransactionClient,
  data: AttendanceEntryInput[],
  tenantId: string,
  organizationId?: string,
  actorId?: string,
) {
  if (data.length === 0) return [];
  const recordIds = [
    ...new Set(data.map((entry) => entry.attendance_record_id)),
  ];
  // Refuse before any entry write: every distinct parent register is checked,
  // and its school leaf (FR-016) is resolved once for every write below.
  const leaves = await assertParentRegistersNotApproved(
    tx,
    recordIds,
    tenantId,
    organizationId,
  );
  const organizationIds = distinctLeaves(leaves);
  const leafOf = (recordId: string) => leafFor(leaves, recordId);
  // Exactly the requested pairs, never registers x learners: (record, student)
  // is unique, so data.length bounds the rows and no correction is left out.
  const existingEntries = await requireAppliedSchema(
    ...REGISTER_CORRECTIONS,
    () =>
      tx.attendance_entries.findMany({
        where: {
          OR: data.map((entry) => ({
            attendance_record_id: entry.attendance_record_id,
            student_id: entry.student_id,
          })),
          tenant_id: tenantId,
          organization_id: { in: organizationIds },
        },
        include: { attendance_entry_corrections: latestCorrection(tenantId) },
        take: data.length,
      }),
  );
  const existingMap = new Map(
    existingEntries.map((entry) => [
      `${entry.attendance_record_id}|${entry.student_id}`,
      effectiveEntry(entry, entry.organization_id),
    ]),
  );
  // Feature 31, rule 13: a corrected mark is never rewritten in place.
  const keepsStored = new Set(
    data
      .map((e) => `${e.attendance_record_id}|${e.student_id}`)
      .filter((key, index) => {
        const prior = existingMap.get(key);
        return prior && !writesStoredMark(prior, data[index].status);
      }),
  );
  // attendance-9: after commit a change to an existing mark is a correction;
  // the plan (and any refusal) is complete before the first write.
  const corrections = planEntryCorrections(data, existingMap, leaves);
  const toUpdate: {
    id: string;
    organizationId: string;
    status: string | undefined;
    notes: string | undefined | null;
    arrival_time: unknown;
    prior: { status: string; original_status?: string };
  }[] = [];
  const toCreate: Prisma.attendance_entriesUncheckedCreateInput[] = [];
  for (const entry of data) {
    const key = `${entry.attendance_record_id}|${entry.student_id}`;
    const existing = existingMap.get(key);
    if (existing) {
      toUpdate.push({
        id: existing.id,
        organizationId: leafOf(entry.attendance_record_id),
        status: keepsStored.has(key) ? undefined : entry.status,
        notes: entry.notes,
        arrival_time: entry.arrival_time,
        prior: existing,
      });
    } else {
      toCreate.push({
        ...withoutCorrectionReason(entry),
        tenant_id: tenantId,
        organization_id: leafOf(entry.attendance_record_id),
        arrival_time: toTimeOfDay(entry.arrival_time),
      });
    }
  }
  const updated = await Promise.all(
    toUpdate.map(async (entry) =>
      writtenEntry(
        await tx.attendance_entries.update({
          where: {
            id: entry.id,
            tenant_id: tenantId,
            organization_id: entry.organizationId,
          },
          data: {
            status: entry.status,
            notes: entry.notes as string | undefined,
            arrival_time: toTimeOfDay(entry.arrival_time),
          },
        }),
        entry.prior,
      ),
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
          organization_id: entry.organization_id,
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
  await recordEntryCorrections(tx, corrections, tenantId, actorId);
  await advanceAttendanceRecordVersions(
    tx,
    recordIds,
    tenantId,
    organizationIds,
  );
  // Every requested pair is returned by its own write. A follow-up read over
  // the record x student cross product is capped and can omit requested rows.
  return [...updated, ...upserted];
}
