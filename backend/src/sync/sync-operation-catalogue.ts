import { SyncableTable } from './sync-helper.service';

/**
 * Closed catalogue of offline operations the server accepts (FR-008). A record
 * is refused unless its operation_id is one of these keys; the table name is
 * never taken from the request, only from this descriptor.
 *
 * clinic_visits is deliberately absent: Feature 07 specifies every clinical
 * operation as online-only, so no clinical record type is offline-admissible
 * (feature 57 Data Requirements) and a clinic_visits write is refused by DTO
 * a write is refused by DTO validation before any read, with zero rows changed.
 *
 * Students and cohorts (classes) are absent for the same reason: feature 22
 * FR-006 ("This feature is online-only in every admitted profile until a
 * release profile names an offline-capable portion with allowlisted generated
 * operation records") and feature 31's offline-capable portion, which names
 * "only attendance capture/commit" for a later native profile. A
 * students.delete or classes.delete intent is therefore an unknown operation,
 * refused before any read; the direct routes (DELETE /students/:id,
 * DELETE /classes/:id) are unchanged.
 */
export type SyncOperationAction = 'upsert' | 'delete';

export interface SyncOperationDescriptor {
  table: SyncableTable;
  action: SyncOperationAction;
}

export const SYNC_OPERATION_IDS = [
  'attendance_records.upsert',
  'grades.upsert',
  'security_rounds.upsert',
  'attendance_records.delete',
  'grades.delete',
  'security_rounds.delete',
] as const;

export type SyncOperationId = (typeof SYNC_OPERATION_IDS)[number];

export const SYNC_OPERATION_CATALOGUE: Record<
  SyncOperationId,
  SyncOperationDescriptor
> = {
  'attendance_records.upsert': {
    table: 'attendance_records',
    action: 'upsert',
  },
  'grades.upsert': { table: 'grades', action: 'upsert' },
  'security_rounds.upsert': { table: 'security_rounds', action: 'upsert' },
  'attendance_records.delete': {
    table: 'attendance_records',
    action: 'delete',
  },
  'grades.delete': { table: 'grades', action: 'delete' },
  'security_rounds.delete': { table: 'security_rounds', action: 'delete' },
};
