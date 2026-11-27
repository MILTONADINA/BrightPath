/**
 * Release admission for the allowlisted offline replay and offline-pack routes
 * (feature 27 FR-003, FR-005, FR-010; API Requirements "Allowlisted replay").
 *
 * Pure functions: no I/O. Each sync record type maps to exactly one native
 * catalogue operation id. A replayed record is admitted only when that
 * operation is in the COMPILED release profile, proven offline and not an
 * effectful provider operation (nativeMayQueue). An unmapped record type is
 * denied, and so is every record type while the profile admits no native
 * operation (FIRST_SCHOOL_PORTAL_V1). The `surface_offline_boundary` database
 * projection is never consulted here, so it can never widen the profile.
 *
 * The denial is DomainException(RELEASE.OPERATION.DISABLED) -> 404 and is
 * raised BEFORE any tenant check, domain read or write, so a disabled
 * operation never touches business data and never leaks whether a record
 * exists. Installing a client, holding a role or reaching a route never
 * admits an operation (FR-003: installing the app enables no offline route).
 */
import { ApiResponse } from '@nestjs/swagger';
import { ASSESSMENT_NOT_FOUND_DESCRIPTION } from '../assessments/assessment-delete-responses.decorator';
import {
  FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  OfflineBoundaryProfile,
} from '../common/graph-offline-boundaries-policy.helper';
import {
  nativeMayQueue,
  nativeOfflineOperationIds,
  pwaRegistrationAllowed,
} from '../common/graph-offline-boundaries-journeys.helper';
import { assertOfflineOperationAdmitted } from '../offline/offline-boundaries.helper';

/**
 * Sync record type -> native catalogue operation id. Only mappings evidenced
 * by the feature spec are listed: the Gherkin for BP-NATIVE-OFFLINE-BOUNDARY-AC-001
 * names attendance capture/commit as the proven offline daily operation, and
 * the catalogue id `attendance.capture.commit` is the one the D2 policy uses.
 *
 * grades, clinic_visits, security_rounds, students and classes have no
 * catalogue operation id in the spec or BLUEPRINT.md, so they are deliberately
 * unmapped and therefore denied (deny by default; open question recorded).
 */
export const SYNC_RECORD_OPERATION_IDS: Readonly<Record<string, string>> =
  Object.freeze({
    attendance_records: 'attendance.capture.commit',
  });

/** Operation id recorded on a denial of an unmapped record type (never the caller's table name). */
export const SYNC_UNMAPPED_OPERATION = 'sync.record.unmapped';

/** Operation id of the offline data pack read (POST /sync/offline-pack). */
export const SYNC_OFFLINE_PACK_OPERATION = 'sync.offline_pack.read';

/** Returns the catalogue operation id for a record type, or undefined when unmapped. */
export function syncRecordOperationId(table: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(SYNC_RECORD_OPERATION_IDS, table)
    ? SYNC_RECORD_OPERATION_IDS[table]
    : undefined;
}

/** True only when the record type maps to an admitted, offline-proven, non-provider operation. */
export function syncReplayAdmitted(
  table: string,
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): boolean {
  const operationId = syncRecordOperationId(table);
  if (!operationId) return false;
  return nativeMayQueue(operationId, profile).allowed;
}

/**
 * POST /sync/:table and POST|PATCH|DELETE /sync/record/:table[/:id]: answers
 * RELEASE.OPERATION.DISABLED before any domain read when the record type's
 * operation is not admitted. Arbitrary HTTP replay is never admitted.
 */
export function assertSyncReplayAdmitted(
  table: string,
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): void {
  assertOfflineOperationAdmitted(
    syncReplayAdmitted(table, profile),
    syncRecordOperationId(table) ?? SYNC_UNMAPPED_OPERATION,
  );
}

/**
 * POST /sync/offline-pack: the pack is the offline read cache of an admitted
 * native operation or PWA journey. With neither admitted it is disabled, the
 * same rule as GET /offline/preload.
 */
export function assertSyncOfflinePackAdmitted(
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): void {
  const admitted =
    pwaRegistrationAllowed(profile) ||
    nativeOfflineOperationIds(profile).length > 0;
  assertOfflineOperationAdmitted(admitted, SYNC_OFFLINE_PACK_OPERATION);
}

const DISABLED_404 =
  'RELEASE.OPERATION.DISABLED: operation not admitted by the release profile';

/**
 * Swagger: the typed 404 a disabled offline operation answers. Push routes
 * ('push') also carry ApiSyncPushBody's grade-only assessment 404; one status
 * holds one description, so the push variant documents both meanings and must
 * be placed ABOVE @ApiSyncPushBody() (applied last, so it is the one kept).
 */
export const ApiSyncOperationDisabled = (
  route: 'push' | 'plain' = 'plain',
): MethodDecorator =>
  ApiResponse({
    status: 404,
    description:
      route === 'push'
        ? `${DISABLED_404}; Grade table only: ${ASSESSMENT_NOT_FOUND_DESCRIPTION}`
        : DISABLED_404,
  });
