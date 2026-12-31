import { FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY } from '../common/graph-offline-boundaries-policy.helper';

/**
 * Feature 27 FR-013: the closed list of operations a published offline version
 * may name. Deny by default: an operation is nameable only by being written
 * here, and no money, permission, publication or erasure operation ever is.
 * Custody, retention and purge are reviewed values, never operator input.
 * The retention period is PROVISIONAL, FOR COUNSEL.
 */
export const OFFLINE_NAMEABLE_OPERATION_IDS = [
  'attendance.capture.commit',
] as const;

export type OfflineNameableOperationId =
  (typeof OFFLINE_NAMEABLE_OPERATION_IDS)[number];

export interface OfflineNameableOperation {
  catalogue_operation_id: OfflineNameableOperationId;
  label: string;
  surface: 'native';
  journey_id: string;
  custody_class: string;
  retention_rule: string;
  purge_rule: string;
}

export const OFFLINE_NAMEABLE_OPERATIONS: readonly OfflineNameableOperation[] =
  [
    {
      catalogue_operation_id: 'attendance.capture.commit',
      label: 'Attendance capture',
      surface: 'native',
      journey_id: 'attendance.capture',
      custody_class: 'tenant_attendance_record',
      retention_rule:
        'PROVISIONAL, FOR COUNSEL: keep until the server acknowledges; after 7 days it needs a person',
      purge_rule:
        'Purge only after acknowledgement; quarantine on withdrawal, never drop',
    },
  ];

/** The profile a published version belongs to: server-derived, never chosen. */
export const OFFLINE_VERSION_PROFILE_ID =
  FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY.profileId;

/** The version key of one nameable operation. */
export function versionKey(operation: OfflineNameableOperation) {
  return {
    profile_id: OFFLINE_VERSION_PROFILE_ID,
    surface: operation.surface,
    journey_id: operation.journey_id,
    catalogue_operation_id: operation.catalogue_operation_id,
  };
}
