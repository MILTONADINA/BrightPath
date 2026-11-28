import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { PRELOAD_DATASET_ROW_CAPS } from '../offline/offline-preload-dataset.helper';
import type {
  PreloadDatasetDescriptor,
  PreloadLeaseSummary,
} from '../offline/offline-preload.types';
import { SyncPullCursorService } from './sync-pull-cursor.service';
import { SyncAuthorizationLeaseService } from './sync-authorization-lease.service';
import { isNarrowed } from './sync-authorization-lease.policy';
import {
  SYNC_DATASET_ATTENDANCE_WINDOW_DAYS,
  SYNC_DATASET_COLLECTIONS,
  SYNC_DATASET_PAGE_MAX,
  loadCollectionPage,
  readSourceState,
} from './sync-dataset-page.helper';
import {
  type SyncPreloadPosition,
  describeSyncPreload,
  preloadBinding,
  preloadRefusal,
  resolveSchoolRelationship,
  resyncRequired,
} from './sync-dataset-preload.helper';
import type {
  SyncDatasetPreloadPage,
  SyncDatasetPreloadRequest,
} from './sync-dataset-preload.service';

/**
 * One preload page of SyncDatasetPreloadService (US-57.1, FR-001, FR-003),
 * after dataset admission: scope, lease and source continuity re-observed with
 * the server clock, then one bounded keyset page bound by a signed cursor.
 */
export async function preloadPage(
  prisma: PrismaService,
  cursors: SyncPullCursorService,
  leases: SyncAuthorizationLeaseService,
  emptyCollections: () => SyncDatasetPreloadPage['collections'],
  req: SyncDatasetPreloadRequest,
  now: Date,
): Promise<SyncDatasetPreloadPage> {
  const version = await resolveSchoolRelationship(
    prisma,
    req.tenantId,
    req.principalId,
    req.schoolId,
  );
  const binding = preloadBinding(
    req.principalId,
    req.tenantId,
    req.schoolId,
    req.datasetId,
  );
  const position = req.cursor
    ? cursors.verifyPosition<SyncPreloadPosition>(req.cursor, binding)
    : null;
  if (req.cursor && !position) {
    throw resyncRequired(
      'Preload cursor is not valid for this principal, school, dataset or schema',
    );
  }
  const partition = {
    principalId: req.principalId,
    tenantId: req.tenantId,
    schoolId: req.schoolId,
    datasetId: req.datasetId,
  };
  const { summary, ended } = await leases.observe(
    partition,
    version,
    now,
    !position,
  );
  const observedAt = position ? new Date(position.observed_at) : now;
  const stale = (observed: PreloadDatasetDescriptor['reasons']) =>
    describeSyncPreload({
      observedAt,
      sourceVersion: position?.source_version ?? null,
      pageCount: position?.page_count ?? 0,
      morePages: false,
      lease: summary,
      observed,
    });

  if (version === null) {
    if (!position && !ended) {
      throw new ForbiddenException(
        'Your role is not scoped to that school for a preload',
      );
    }
    throw preloadRefusal(
      ErrorCode.SYNC_PRELOAD_SCOPE_REVOKED,
      'Preload scope was revoked; lock the cached partition',
      stale(['SCOPE_REVOKED']),
    );
  }
  if (position) {
    assertContinuable(position, version, summary, ended?.reason, stale);
  }
  const attendanceSince = position
    ? new Date(position.attendance_since)
    : new Date(
        now.getTime() - SYNC_DATASET_ATTENDANCE_WINDOW_DAYS * 86_400_000,
      );
  const scope = {
    tenantId: req.tenantId,
    schoolId: req.schoolId,
    principalId: req.principalId,
    attendanceSince,
  };
  const source = await readSourceState(prisma, scope);
  const limit =
    position?.limit ??
    Math.min(req.limit ?? SYNC_DATASET_PAGE_MAX, SYNC_DATASET_PAGE_MAX);

  if (!position) {
    const over = SYNC_DATASET_COLLECTIONS.filter(
      (c) => source.counts[c] > PRELOAD_DATASET_ROW_CAPS[c],
    );
    if (over.length > 0) {
      throw preloadRefusal(
        ErrorCode.SYNC_PRELOAD_CAPACITY,
        'Dataset exceeds the profile capacity for this device',
        describeSyncPreload({
          observedAt,
          sourceVersion: source.sourceVersion,
          pageCount: 0,
          morePages: false,
          lease: summary,
          truncated: over,
        }),
      );
    }
  } else if (position.source_version !== source.sourceVersion) {
    // Rows changed behind the keyset: earlier pages may miss them (CURSOR_GAP).
    return {
      dataset: stale(['CURSOR_GAP']),
      page: position.page + 1,
      collections: emptyCollections(),
      next_cursor: null,
    };
  }

  const collections = emptyCollections();
  const after = { ...(position?.after ?? {}) };
  const done = new Set(position?.done ?? []);
  for (const c of SYNC_DATASET_COLLECTIONS) {
    if (done.has(c)) continue;
    const { rows, more } = await loadCollectionPage(
      prisma,
      c,
      scope,
      after[c] ?? null,
      limit,
    );
    collections[c] = rows;
    if (rows.length > 0) after[c] = String(rows[rows.length - 1].id);
    if (!more) done.add(c);
  }
  const pageCount =
    position?.page_count ??
    Math.max(
      1,
      ...SYNC_DATASET_COLLECTIONS.map((c) =>
        Math.ceil(source.counts[c] / limit),
      ),
    );
  const page = (position?.page ?? 0) + 1;
  const morePages = done.size < SYNC_DATASET_COLLECTIONS.length;
  const next: SyncPreloadPosition = {
    lease_id: summary.lease_id,
    source_version: source.sourceVersion,
    relationship_version: version,
    observed_at: observedAt.toISOString(),
    attendance_since: attendanceSince.toISOString(),
    limit,
    page,
    page_count: pageCount,
    after,
    done: [...done],
  };
  return {
    dataset: describeSyncPreload({
      observedAt,
      sourceVersion: source.sourceVersion,
      pageCount,
      morePages,
      lease: summary,
    }),
    page,
    collections,
    next_cursor: morePages ? cursors.issuePosition(binding, next) : null,
  };
}

/** Continuation refusals: narrowed scope, ended or replaced lease. */
function assertContinuable(
  position: SyncPreloadPosition,
  version: string,
  lease: PreloadLeaseSummary,
  endedReason: string | undefined,
  stale: (r: PreloadDatasetDescriptor['reasons']) => PreloadDatasetDescriptor,
): void {
  if (
    position.relationship_version !== version ||
    endedReason === 'SCOPE_NARROWED'
  ) {
    if (
      endedReason === 'SCOPE_NARROWED' ||
      isNarrowed(position.relationship_version, version)
    ) {
      throw preloadRefusal(
        ErrorCode.SYNC_PRELOAD_SCOPE_NARROWED,
        'Preload scope narrowed since the first page; lock the cached partition',
        stale(['SCOPE_NARROWED']),
      );
    }
    throw resyncRequired('Preload scope changed since the first page');
  }
  if (lease.state === 'EXPIRED') {
    throw preloadRefusal(
      ErrorCode.SYNC_LEASE_EXPIRED,
      'Authorization lease expired; lock the cached partition',
      stale(['LEASE_EXPIRED']),
    );
  }
  if (lease.state === 'REVOKED') {
    throw preloadRefusal(
      ErrorCode.SYNC_LEASE_REVOKED,
      'Authorization lease was revoked; lock the cached partition',
      stale(['LEASE_REVOKED']),
    );
  }
  if (position.lease_id !== lease.lease_id) {
    throw preloadRefusal(
      ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED,
      'The lease this cursor was issued under was replaced',
      stale(['CURSOR_GAP']),
    );
  }
}
