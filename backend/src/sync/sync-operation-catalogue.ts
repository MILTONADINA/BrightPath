import { SyncableTable } from './sync-helper.service';

/**
 * Closed catalogue of offline operations the server accepts (FR-008). A record
 * is refused unless its operation_id is one of these keys; the table name is
 * never taken from the request, only from this descriptor.
 */
export type SyncOperationAction = 'upsert' | 'delete';

export interface SyncOperationDescriptor {
  table: SyncableTable;
  action: SyncOperationAction;
}

export const SYNC_OPERATION_IDS = [
  'attendance_records.upsert',
  'grades.upsert',
  'clinic_visits.upsert',
  'security_rounds.upsert',
  'attendance_records.delete',
  'grades.delete',
  'clinic_visits.delete',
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
  'clinic_visits.upsert': { table: 'clinic_visits', action: 'upsert' },
  'security_rounds.upsert': { table: 'security_rounds', action: 'upsert' },
  'attendance_records.delete': {
    table: 'attendance_records',
    action: 'delete',
  },
  'grades.delete': { table: 'grades', action: 'delete' },
  'clinic_visits.delete': { table: 'clinic_visits', action: 'delete' },
  'security_rounds.delete': { table: 'security_rounds', action: 'delete' },
  'students.delete': { table: 'students', action: 'delete' },
  'classes.delete': { table: 'classes', action: 'delete' },
};
