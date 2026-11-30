import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { toTimeOfDay } from '../common/time-of-day.helper';
import { ATTENDANCE_RECORD_STATUS } from './attendance-record-status';

/** An entry write as the routes receive it: the entry plus an optional reason. */
export type AttendanceEntryInput =
  Prisma.attendance_entriesUncheckedCreateInput & {
    correction_reason?: string;
  };

export const ATTENDANCE_CORRECTION_REASON_REQUIRED =
  'This register is committed: changing an existing mark is a correction and needs a correction_reason';

/** The entry as the table takes it (the reason is never a column). */
export function withoutCorrectionReason(
  input: AttendanceEntryInput,
): Prisma.attendance_entriesUncheckedCreateInput {
  const { correction_reason: _reason, ...entry } = input;
  return entry;
}

interface StoredEntry {
  id: string;
  organization_id: string | null;
  attendance_record_id: string;
  student_id: string;
  status: string;
  notes: string | null;
  arrival_time: Date | null;
}

const valuesOf = (e: {
  status?: string | null;
  notes?: string | null;
  arrival_time?: Date | string | null;
}) => ({
  status: e.status ?? null,
  notes: e.notes ?? null,
  arrival_time: toTimeOfDay(e.arrival_time)?.toISOString() ?? null,
});

/** Whether the incoming write would alter any field the entry already holds. */
function alters(existing: StoredEntry, incoming: AttendanceEntryInput) {
  return (
    incoming.status !== existing.status ||
    (incoming.notes !== undefined &&
      (incoming.notes ?? null) !== existing.notes) ||
    (toTimeOfDay(incoming.arrival_time) !== undefined &&
      valuesOf(incoming).arrival_time !== valuesOf(existing).arrival_time)
  );
}

export interface PlannedCorrection {
  existing: StoredEntry;
  incoming: AttendanceEntryInput;
  organizationId: string;
}

/**
 * Before commit a mark is overwritten in place. After commit (any register
 * status other than draft; approved is refused earlier) a change to an
 * existing mark is a correction: it needs a reason, and the prior value is
 * kept. The plan is complete before any write, so a refusal leaves no change.
 */
export function planEntryCorrections(
  incoming: readonly AttendanceEntryInput[],
  existingByKey: ReadonlyMap<string, StoredEntry>,
  leaves: ReadonlyMap<string, { organizationId: string; status: string }>,
): PlannedCorrection[] {
  const planned: PlannedCorrection[] = [];
  for (const entry of incoming) {
    const leaf = leaves.get(entry.attendance_record_id);
    const existing = existingByKey.get(
      `${entry.attendance_record_id}|${entry.student_id}`,
    );
    const committed = leaf?.status !== ATTENDANCE_RECORD_STATUS.DRAFT;
    if (!leaf || !existing || !committed || !alters(existing, entry)) continue;
    if (!entry.correction_reason?.trim()) {
      throw new ConflictException(ATTENDANCE_CORRECTION_REASON_REQUIRED);
    }
    planned.push({
      existing,
      incoming: entry,
      organizationId: leaf.organizationId,
    });
  }
  return planned;
}

/** Writes each correction fact (prior value, new value, reason) on the caller's tx. */
export async function recordEntryCorrections(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  planned: readonly PlannedCorrection[],
  tenantId: string,
  actorId: string | undefined,
): Promise<void> {
  for (const { existing, incoming, organizationId } of planned) {
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorId ?? null,
        school_id: organizationId,
        action: 'UPDATE',
        resource_type: 'AttendanceEntry',
        resource_id: existing.id,
        changes: {
          attendance_record_id: existing.attendance_record_id,
          student_id: existing.student_id,
          prior: valuesOf(existing),
          next: valuesOf({
            status: incoming.status,
            notes:
              incoming.notes === undefined ? existing.notes : incoming.notes,
            arrival_time:
              toTimeOfDay(incoming.arrival_time) ?? existing.arrival_time,
          }),
          reason: incoming.correction_reason?.trim(),
        },
        status: 'success',
      },
    });
  }
}
