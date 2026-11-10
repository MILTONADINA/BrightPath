import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';

/** FR-021: the one versioned conflict shape every operation conflict answers with. */
export const SYNC_CONFLICT_RESULT_VERSION = 'FR-021.v1' as const;

/**
 * Re-wraps a SYNC_CONFLICT raised by the upsert/grade path into one versioned
 * result that retains BOTH the authored version (the client's base and payload)
 * and the server version, and states that resolution is explicit. Any other
 * error is returned unchanged so no other refusal is reshaped.
 */
export function versionedOperationConflict(
  dto: SyncOperationRecordDto,
  payload: Record<string, unknown>,
  err: unknown,
): unknown {
  if (
    !(err instanceof DomainException) ||
    err.code !== ErrorCode.SYNC_CONFLICT
  ) {
    return err;
  }
  const details = err.details ?? {};
  return new DomainException(
    ErrorCode.SYNC_CONFLICT,
    'Conflict retained: authored and server versions require explicit resolution',
    {
      conflict_version: SYNC_CONFLICT_RESULT_VERSION,
      intent_id: dto.intent_id,
      operation_id: dto.operation_id,
      record_id: dto.record_id,
      resolution: 'explicit_resolution_required',
      authored_version: { base_version: dto.base_version ?? null, payload },
      server_version: details.server_record ?? null,
      server_updated_at: details.server_updated_at ?? null,
      server_id: details.server_id ?? null,
    },
  );
}
