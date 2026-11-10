import {
  SYNC_OPERATION_IDS,
  SyncOperationId,
} from './sync-operation-catalogue';

/**
 * FR-020: conflicts are domain-declared per operation. A generic timestamp,
 * server-wins or client-wins rule may never erase evidence, so the only kinds
 * are an explicit conflict (both versions retained, resolved by a versioned
 * domain resolution) and a commutative merge. A commutative merge is granted
 * only where a contract explicitly proves commutativity; none is proven yet,
 * so every catalogue operation is an explicit conflict.
 */
export type SyncConflictKind = 'explicit_conflict' | 'commutative_merge';

export interface SyncOperationConflictContract {
  kind: SyncConflictKind;
  /** Both authored and server versions are retained as evidence. */
  retainsBothVersions: true;
}

const EXPLICIT: SyncOperationConflictContract = {
  kind: 'explicit_conflict',
  retainsBothVersions: true,
};

export const SYNC_OPERATION_CONFLICT_CONTRACTS: Record<
  SyncOperationId,
  SyncOperationConflictContract
> = {
  'attendance_records.upsert': EXPLICIT,
  'grades.upsert': EXPLICIT,
  'clinic_visits.upsert': EXPLICIT,
  'security_rounds.upsert': EXPLICIT,
  'attendance_records.delete': EXPLICIT,
  'grades.delete': EXPLICIT,
  'clinic_visits.delete': EXPLICIT,
  'security_rounds.delete': EXPLICIT,
  'students.delete': EXPLICIT,
  'classes.delete': EXPLICIT,
};

/** The conflict contract of one catalogue operation. Fails closed when absent. */
export function conflictContractFor(
  operationId: SyncOperationId,
): SyncOperationConflictContract {
  if (
    !Object.prototype.hasOwnProperty.call(
      SYNC_OPERATION_CONFLICT_CONTRACTS,
      operationId,
    )
  ) {
    throw new Error(`No conflict contract declared for ${operationId}`);
  }
  return SYNC_OPERATION_CONFLICT_CONTRACTS[operationId];
}

/** Every catalogue operation declares a contract; no timestamp/server-wins rule exists. */
export function undeclaredConflictContracts(): SyncOperationId[] {
  return SYNC_OPERATION_IDS.filter(
    (id) =>
      !Object.prototype.hasOwnProperty.call(
        SYNC_OPERATION_CONFLICT_CONTRACTS,
        id,
      ),
  );
}
