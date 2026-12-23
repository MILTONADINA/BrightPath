import { ConflictException } from '@nestjs/common';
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
import { assertParentRegistersNotApproved } from './attendance-approved-register-guard';
import { atTimestampVersion } from '../common/timestamp-version';
import { distinctLeaves, leafFor } from './attendance-leaf-scope.helper';
import {
  planEntryCorrections,
  recordEntryCorrections,
  withoutCorrectionReason,
  type AttendanceEntryInput,
} from './attendance-entry-correction.helper';

/**
 * Advance the version of every attendance aggregate whose entries changed.
 * The old updated_at participates in each UPDATE predicate, so two writers
 * cannot both commit entry snapshots based on the same aggregate version.
 */
export async function advanceAttendanceRecordVersions(
  tx: Prisma.TransactionClient,
  recordIds: string[],
  tenantId: string,
  organizationIds: readonly string[],
): Promise<void> {
  const ids = [...new Set(recordIds)];
  if (ids.length === 0) return;

  // FR-016: tenant AND the registers' resolved school leaves.
  const records = await tx.attendance_records.findMany({
    where: {
      id: { in: ids },
      tenant_id: tenantId,
      organization_id: { in: [...organizationIds] },
    },
    select: { id: true, updated_at: true, organization_id: true },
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
          organization_id: record.organization_id,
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
  input: AttendanceEntryInput,
  tenantId: string,
  actorId?: string,
) {
  const data = withoutCorrectionReason(input);
  const leaves = await assertParentRegistersNotApproved(
    tx,
    [data.attendance_record_id],
    tenantId,
  );
  // FR-016: the entry's leaf is its register's leaf, never the client's.
  const organizationId = leafFor(leaves, data.attendance_record_id);
  // attendance-9: after commit a change to an existing mark is a correction.
  const [stored] = await requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
    tx.attendance_entries.findMany({
      where: {
        attendance_record_id: data.attendance_record_id,
        student_id: data.student_id,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      include: { attendance_entry_corrections: latestCorrection(tenantId) },
      take: 1,
    }),
  );
  const prior = stored && effectiveEntry(stored, organizationId);
  // Feature 31, rule 13: a corrected mark is never rewritten in place.
  const writesStatus = !prior || writesStoredMark(prior, data.status);
  const corrections = planEntryCorrections(
    [input],
    new Map(
      prior ? [[`${data.attendance_record_id}|${data.student_id}`, prior]] : [],
    ),
    leaves,
  );
  const saved = await tx.attendance_entries.upsert({
    where: {
      attendance_record_id_student_id: {
        attendance_record_id: data.attendance_record_id,
        student_id: data.student_id,
      },
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    create: {
      ...data,
      tenant_id: tenantId,
      organization_id: organizationId,
      arrival_time: toTimeOfDay(data.arrival_time),
    },
    update: {
      status: writesStatus ? data.status : undefined,
      notes: data.notes,
      arrival_time: toTimeOfDay(data.arrival_time),
    },
  });
  await recordEntryCorrections(tx, corrections, tenantId, actorId);
  await advanceAttendanceRecordVersions(
    tx,
    [data.attendance_record_id],
    tenantId,
    distinctLeaves(leaves),
  );
  return writtenEntry(saved, prior);
}
