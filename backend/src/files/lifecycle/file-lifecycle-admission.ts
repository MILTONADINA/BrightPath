import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  FILE_LIFECYCLE_OPERATIONS,
  FILE_OPERATIONS_ENABLED,
  FileLifecycleOperation,
} from './file-lifecycle-policy';

/**
 * FR-018 / OWNER-FILE-001: every file lifecycle operation answers the single
 * registered disabled-operation response before ANY domain read while the
 * profile does not admit files. Called first by every lifecycle service
 * method, so a compiled route can never reach storage or the database.
 */
export function assertFileOperationAdmitted(
  operation: FileLifecycleOperation,
  enabled: boolean = FILE_OPERATIONS_ENABLED,
): void {
  if (enabled) return;
  throw new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not enabled in the active release profile.',
    { catalogue_operation_id: operation },
  );
}

/**
 * The legacy `/files/upload-url` and `/files/confirm` routes are migrated onto
 * the reservation contract (no parallel second file API, feature 15
 * current-state delta item 2). They cannot satisfy it — the legacy body
 * carries no intent, scope or checksum and the legacy confirm takes a caller
 * path — so after admission they answer a typed pointer to the lifecycle.
 */
export function refuseLegacyFileRoute(
  operation:
    | typeof FILE_LIFECYCLE_OPERATIONS.LEGACY_UPLOAD_URL
    | typeof FILE_LIFECYCLE_OPERATIONS.LEGACY_CONFIRM,
  enabled: boolean = FILE_OPERATIONS_ENABLED,
): never {
  assertFileOperationAdmitted(operation, enabled);
  throw new DomainException(
    ErrorCode.FILE_LIFECYCLE_REQUIRED,
    'Use POST /files/reservations and /files/reservations/{ref}/confirm.',
    { catalogue_operation_id: operation },
  );
}
