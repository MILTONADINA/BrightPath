import { SyncableTable } from './sync-helper.service';

/**
 * Closed catalogue of offline operations the server accepts (FR-008). A record
 * is refused unless its operation_id is one of these keys; the table name is
 * never taken from the request, only from this descriptor.
 *
 * clinic_visits is deliberately absent: Feature 07 specifies every clinical
 * operation as online-only, so no clinical record type is offline-admissible
 * (feature 57 Data Requirements) and a clinic_visits write is refused by DTO
 * validation before any read, with zero rows changed.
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
  'students.delete',
  'classes.delete',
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
  'students.delete': { table: 'students', action: 'delete' },
  'classes.delete': { table: 'classes', action: 'delete' },
};
