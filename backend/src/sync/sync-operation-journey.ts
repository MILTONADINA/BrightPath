import {
  OfflineJourneyDescriptor,
  assertOfflineJourneyAdmitted,
} from '../offline/offline-journey-descriptor';
import {
  SYNC_OPERATION_IDS,
  SyncOperationId,
} from './sync-operation-catalogue';

/**
 * Per-operation journey descriptors (features/feature-57 FR-006,
 * BP-OFFLINE-JOURNEY-ADMISSION-001). Every catalogue operation carries its own
 * reviewed custody, queue, revocation and reset contract. An operation without
 * an admitted descriptor is refused before any write, so adding a catalogue
 * entry alone never enables offline behaviour. The registry is reviewed code,
 * never request input.
 *
 * Values mirror the in-repo offline contracts: queue bound = the native
 * SyncQueueManager.maxQueueSize (500); revocation follows FR-018 (401 locks,
 * 403 or assignment revocation purges); reset discloses unsynced loss before
 * any destructive reset (FR-023). These are reviewed defaults for this
 * repository, not a signed release profile (ADR-007 is still proposed).
 */
const SHARED_QUEUE_BOUND = 500;
const SHARED_REVOCATION_POLICY =
  'lock_on_401_purge_on_403_or_assignment_revocation';
const SHARED_RESET_BEHAVIOUR =
  'disclose_unsynced_loss_before_destructive_reset';

function descriptorFor(journeyId: string): OfflineJourneyDescriptor {
  return {
    journey_id: journeyId,
    descriptor_version: 1,
    schema_version: 1,
    queue_bound: SHARED_QUEUE_BOUND,
    revocation_policy: SHARED_REVOCATION_POLICY,
    reset_behaviour: SHARED_RESET_BEHAVIOUR,
  };
}

export const SYNC_OPERATION_JOURNEYS: Record<
  SyncOperationId,
  OfflineJourneyDescriptor
> = {
  'attendance_records.upsert': descriptorFor('attendance_records.upsert'),
  'grades.upsert': descriptorFor('grades.upsert'),
  'clinic_visits.upsert': descriptorFor('clinic_visits.upsert'),
  'security_rounds.upsert': descriptorFor('security_rounds.upsert'),
  'attendance_records.delete': descriptorFor('attendance_records.delete'),
  'grades.delete': descriptorFor('grades.delete'),
  'clinic_visits.delete': descriptorFor('clinic_visits.delete'),
  'security_rounds.delete': descriptorFor('security_rounds.delete'),
  'students.delete': descriptorFor('students.delete'),
  'classes.delete': descriptorFor('classes.delete'),
};

/**
 * Throws OFFLINE.JOURNEY_NOT_ADMITTED before any read or write when the
 * operation has no journey descriptor (missing registry entry) or the
 * descriptor is incomplete.
 */
export function assertSyncOperationJourneyAdmitted(
  operationId: string,
  journeys: Partial<
    Record<SyncOperationId, OfflineJourneyDescriptor>
  > = SYNC_OPERATION_JOURNEYS,
): void {
  const descriptor = (SYNC_OPERATION_IDS as readonly string[]).includes(
    operationId,
  )
    ? journeys[operationId as SyncOperationId]
    : undefined;
  if (!descriptor) {
    assertOfflineJourneyAdmitted({
      journey_id: operationId,
      descriptor_version: 0,
      schema_version: null,
      queue_bound: null,
      revocation_policy: null,
      reset_behaviour: null,
    });
    return;
  }
  assertOfflineJourneyAdmitted(descriptor);
}
