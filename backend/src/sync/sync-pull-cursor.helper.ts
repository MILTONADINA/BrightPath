import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { OfflinePackRequestDto } from './dto/offline-pack-request.dto';
import {
  SYNC_PULL_SCHEMA_VERSION,
  SyncPullBinding,
  SyncPullCursorService,
} from './sync-pull-cursor.service';

/**
 * The school leaf a pull cursor is bound to (FR-016, FR-028). A tenant-wide
 * actor binds to 'tenant-wide'; a school-scoped actor binds to its sorted school
 * ids, so a cursor minted for school A is denied to school B.
 */
export function pullSchoolBinding(scope: ActorOrganizationScope): string {
  if (scope.tenantWide) return 'tenant-wide';
  return `schools:${[...scope.organizationIds].sort().join(',')}`;
}

export interface SyncPullRequest {
  binding: SyncPullBinding;
  /** Checkpoint to resume from, or null for a full pull. */
  since: Date | null;
}

/** Overlap rewound behind the pull instant so late-committed rows re-deliver. */
const SYNC_OVERLAP_MS = 60_000;

/**
 * Next checkpoint captured BEFORE the reads, rewound by an overlap margin.
 * updated_at is stamped at statement time but a row becomes visible only at
 * COMMIT, so a write that started before this pull but commits during the read
 * assembly has updated_at < now; a strict `updated_at > lastSync=now` captured
 * after the reads would skip it forever. Rewinding re-delivers recently-changed
 * rows on the next pull (idempotent upsert on the device).
 */
export function nextPullCheckpoint(now = Date.now()): string {
  return new Date(now - SYNC_OVERLAP_MS).toISOString();
}

/**
 * Resolves the binding and resume point for one pull (FR-016, FR-017). A raw
 * `since` timestamp is refused outright; a cursor that fails verification for
 * this principal, tenant, school, dataset or schema demands a bounded full
 * resync and never advances the device past unapplied data.
 */
export function resolvePullRequest(
  cursors: SyncPullCursorService,
  data: OfflinePackRequestDto,
  principal: string,
  tenant: string,
  scope: ActorOrganizationScope,
): SyncPullRequest {
  const binding: SyncPullBinding = {
    principal,
    tenant,
    school: pullSchoolBinding(scope),
    dataset: [...new Set(data.tables)].sort().join(','),
    schemaVersion: SYNC_PULL_SCHEMA_VERSION,
  };
  if (data.since !== undefined) {
    throw resyncRequired(
      'Raw since timestamps are refused; resume with the signed cursor',
    );
  }
  if (data.cursor === undefined) return { binding, since: null };
  const since = cursors.verify(data.cursor, binding);
  if (!since) {
    throw resyncRequired(
      'Pull cursor is not valid for this principal, scope, dataset or schema',
    );
  }
  return { binding, since };
}

function resyncRequired(message: string): DomainException {
  return new DomainException(
    ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED,
    `${message}; perform a bounded full resync`,
    { resync: 'FULL' },
  );
}
