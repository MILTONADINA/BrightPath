import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { StoredConflict } from './sync-conflict-store.helper';

/** FR-021: the one versioned conflict shape every operation conflict answers with. */
export const SYNC_CONFLICT_RESULT_VERSION = 'FR-021.v1' as const;

/** What a refusal tells us about the server side of a conflict. */
export interface ConflictFacts {
  serverVersion: Record<string, unknown> | null;
  serverUpdatedAt: string | null;
  serverId: string | null;
  withdrawn: boolean;
}

/**
 * Reads the server side of a SYNC_CONFLICT or SYNC_BASE_VERSION_STALE refusal.
 * Any other error is not a conflict and returns null, so no other refusal is
 * reshaped. A withdrawn-grade conflict keeps the withdrawn row as the server
 * version (never null).
 */
export function conflictFactsFrom(err: unknown): ConflictFacts | null {
  if (
    !(err instanceof DomainException) ||
    (err.code !== ErrorCode.SYNC_CONFLICT &&
      err.code !== ErrorCode.SYNC_BASE_VERSION_STALE)
  ) {
    return null;
  }
  const d = err.details ?? {};
  const record = d.server_record;
  return {
    serverVersion:
      record && typeof record === 'object'
        ? (record as Record<string, unknown>)
        : null,
    serverUpdatedAt:
      typeof d.server_updated_at === 'string' ? d.server_updated_at : null,
    serverId: typeof d.server_id === 'string' ? d.server_id : null,
    withdrawn: d.withdrawn === true,
  };
}

/**
 * The versioned conflict result retaining BOTH the authored version (the
 * client's base and payload) and the server version, naming the persisted
 * conflict a resolver acts on. Resolution is always explicit.
 */
export function versionedConflictError(
  dto: SyncOperationRecordDto,
  payload: Record<string, unknown>,
  facts: ConflictFacts,
  stored: Pick<StoredConflict, 'id'>,
): DomainException {
  return new DomainException(
    ErrorCode.SYNC_CONFLICT,
    'Conflict retained: authored and server versions require explicit resolution',
    {
      conflict_version: SYNC_CONFLICT_RESULT_VERSION,
      conflict_id: stored.id,
      resolution_version: 1,
      intent_id: dto.intent_id,
      operation_id: dto.operation_id,
      record_id: dto.record_id,
      resolution: 'explicit_resolution_required',
      authored_version: { base_version: dto.base_version ?? null, payload },
      server_version: facts.serverVersion,
      server_updated_at: facts.serverUpdatedAt,
      server_id: facts.serverId,
      withdrawn: facts.withdrawn,
    },
  );
}
