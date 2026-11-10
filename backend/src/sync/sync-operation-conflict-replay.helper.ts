import { ConflictException } from '@nestjs/common';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { StoredConflict } from './sync-conflict-store.helper';
import { semanticDigest } from './sync-operation-digest.helper';
import {
  versionedConflictError,
  type ConflictFacts,
} from './sync-operation-conflict-result';

/**
 * A replay of an intent that already produced a conflict (ZERO_OR_ONE): the
 * stored conflict is answered again and no second effect is attempted. A
 * resolved conflict answers success (the intent is closed); an open one answers
 * the same versioned result. A different body or another author for the same
 * intent id is the canonical reused-with-different-request refusal.
 */
export async function replayStoredConflict(
  db: JoinableDbClient,
  prior: StoredConflict,
  dto: SyncOperationRecordDto,
  payload: Record<string, unknown>,
  principalId: string,
): Promise<{ success: true }> {
  const authored = prior.authored_version as {
    base_version?: string | null;
    payload?: Record<string, unknown>;
  } | null;
  const sameRequest =
    prior.principal_id === principalId &&
    prior.operation_id === dto.operation_id &&
    prior.record_id === dto.record_id &&
    semanticDigest(
      prior.operation_id,
      prior.record_id,
      authored?.payload ?? {},
    ) === dto.semantic_digest;
  if (!sameRequest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent is already bound to different request content.',
    });
  }
  const resolutions = await db.sync_conflict_resolutions.count({
    where: { tenant_id: prior.tenant_id, conflict_id: prior.id },
  });
  if (resolutions > 0) return { success: true };
  const server = prior.server_version;
  const facts: ConflictFacts = {
    serverVersion:
      server && typeof server === 'object' && !Array.isArray(server)
        ? server
        : null,
    serverUpdatedAt: prior.server_updated_at?.toISOString() ?? null,
    serverId: prior.record_id,
    withdrawn: false,
  };
  throw versionedConflictError(dto, payload, facts, prior);
}
