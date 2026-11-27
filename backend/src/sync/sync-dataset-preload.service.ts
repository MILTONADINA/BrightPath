import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import {
  PRELOAD_DATASET_ID,
  PRELOAD_DATASET_ROW_CAPS,
} from '../offline/offline-preload-dataset.helper';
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
  type SyncDatasetCollection,
  loadCollectionPage,
  readSourceState,
} from './sync-dataset-page.helper';
import {
  type SyncPreloadPosition,
  assertPreloadDatasetAdmitted,
  describeSyncPreload,
  preloadBinding,
  preloadRefusal,
  resolveSchoolRelationship,
  resyncRequired,
} from './sync-dataset-preload.helper';

export interface SyncDatasetPreloadRequest {
  datasetId: string;
  principalId: string;
  tenantId: string;
  schoolId: string;
  cursor?: string;
  limit?: number;
}

export interface SyncDatasetPreloadPage {
  dataset: PreloadDatasetDescriptor;
  page: number;
  collections: Record<SyncDatasetCollection, Array<Record<string, unknown>>>;
  next_cursor: string | null;
}

const emptyCollections = () =>
  Object.fromEntries(SYNC_DATASET_COLLECTIONS.map((c) => [c, []])) as unknown as SyncDatasetPreloadPage['collections'];

/**
 * GET /sync/datasets/:datasetId/preload and lease renewal (US-57.1, FR-001,
 * FR-003). Admission (closed list, release profile, journey descriptor) runs
 * before any domain read. One bounded keyset page per call, bound by a signed
 * cursor to principal/tenant/school/dataset/schema. Scope, lease and source
 * continuity are re-observed on every page with the server clock; anything
 * short of complete, current and leased is labelled UNAVAILABLE or STALE.
 */
@Injectable()
export class SyncDatasetPreloadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cursors: SyncPullCursorService,
    private readonly leases: SyncAuthorizationLeaseService,
  ) {}

  async preload(
    req: SyncDatasetPreloadRequest,
    now: Date,
  ): Promise<SyncDatasetPreloadPage> {
    assertPreloadDatasetAdmitted(req.datasetId);
    const version = await resolveSchoolRelationship(
      this.prisma, req.tenantId, req.principalId, req.schoolId,
    );
    const binding = preloadBinding(req.principalId, req.tenantId, req.schoolId, req.datasetId);
    const position = req.cursor
      ? this.cursors.verifyPosition<SyncPreloadPosition>(req.cursor, binding)
      : null;
    if (req.cursor && !position) {
      throw resyncRequired('Preload cursor is not valid for this principal, school, dataset or schema');
    }
    const partition = {
      principalId: req.principalId, tenantId: req.tenantId,
      schoolId: req.schoolId, datasetId: req.datasetId,
    };
    const { summary, ended } = await this.leases.observe(partition, version, now, !position);
    const observedAt = position ? new Date(position.observed_at) : now;
    const stale = (observed: PreloadDatasetDescriptor['reasons']) =>
      describeSyncPreload({
        observedAt, sourceVersion: position?.source_version ?? null,
        pageCount: position?.page_count ?? 0, morePages: false, lease: summary, observed,
      });

    if (version === null) {
      if (!position && !ended) {
        throw new ForbiddenException('Your role is not scoped to that school for a preload');
      }
      throw preloadRefusal(ErrorCode.SYNC_PRELOAD_SCOPE_REVOKED,
        'Preload scope was revoked; lock the cached partition', stale(['SCOPE_REVOKED']));
    }
    if (position) {
      this.assertContinuable(position, version, summary, ended?.reason, stale);
    }
    const attendanceSince = position
      ? new Date(position.attendance_since)
      : new Date(now.getTime() - SYNC_DATASET_ATTENDANCE_WINDOW_DAYS * 86_400_000);
    const scope = { tenantId: req.tenantId, schoolId: req.schoolId, principalId: req.principalId, attendanceSince };
    const source = await readSourceState(this.prisma, scope);
    const limit = position?.limit ?? Math.min(req.limit ?? SYNC_DATASET_PAGE_MAX, SYNC_DATASET_PAGE_MAX);

    if (!position) {
      const over = SYNC_DATASET_COLLECTIONS.filter((c) => source.counts[c] > PRELOAD_DATASET_ROW_CAPS[c]);
      if (over.length > 0) {
        throw preloadRefusal(ErrorCode.SYNC_PRELOAD_CAPACITY,
          'Dataset exceeds the profile capacity for this device',
          describeSyncPreload({ observedAt, sourceVersion: source.sourceVersion, pageCount: 0,
            morePages: false, lease: summary, truncated: over }));
      }
    } else if (position.source_version !== source.sourceVersion) {
      // Rows changed behind the keyset: earlier pages may miss them (CURSOR_GAP).
      return { dataset: stale(['CURSOR_GAP']), page: position.page + 1, collections: emptyCollections(), next_cursor: null };
    }

    const collections = emptyCollections();
    const after = { ...(position?.after ?? {}) };
    const done = new Set(position?.done ?? []);
    for (const c of SYNC_DATASET_COLLECTIONS) {
      if (done.has(c)) continue;
      const { rows, more } = await loadCollectionPage(this.prisma, c, scope, after[c] ?? null, limit);
      collections[c] = rows;
      if (rows.length > 0) after[c] = String(rows[rows.length - 1].id);
      if (!more) done.add(c);
    }
    const pageCount = position?.page_count ?? Math.max(1, ...SYNC_DATASET_COLLECTIONS.map((c) => Math.ceil(source.counts[c] / limit)));
    const page = (position?.page ?? 0) + 1;
    const morePages = done.size < SYNC_DATASET_COLLECTIONS.length;
    const next: SyncPreloadPosition = {
      lease_id: summary.lease_id, source_version: source.sourceVersion,
      relationship_version: version, observed_at: observedAt.toISOString(),
      attendance_since: attendanceSince.toISOString(), limit, page,
      page_count: pageCount, after, done: [...done],
    };
    return {
      dataset: describeSyncPreload({ observedAt, sourceVersion: source.sourceVersion, pageCount, morePages, lease: summary }),
      page,
      collections,
      next_cursor: morePages ? this.cursors.issuePosition(binding, next) : null,
    };
  }

  /** POST /sync/leases/:leaseId/renew: online-only, server clock, monotonic. */
  async renewLease(
    leaseId: string, principalId: string, tenantId: string, schoolId: string, now: Date,
  ): Promise<PreloadLeaseSummary> {
    assertPreloadDatasetAdmitted(PRELOAD_DATASET_ID);
    const version = await resolveSchoolRelationship(this.prisma, tenantId, principalId, schoolId);
    return this.leases.renew(
      leaseId,
      { principalId, tenantId, schoolId, datasetId: PRELOAD_DATASET_ID },
      version,
      now,
    );
  }

  /** Continuation refusals: narrowed scope, ended or replaced lease. */
  private assertContinuable(
    position: SyncPreloadPosition,
    version: string,
    lease: PreloadLeaseSummary,
    endedReason: string | undefined,
    stale: (r: PreloadDatasetDescriptor['reasons']) => PreloadDatasetDescriptor,
  ): void {
    if (position.relationship_version !== version || endedReason === 'SCOPE_NARROWED') {
      if (endedReason === 'SCOPE_NARROWED' || isNarrowed(position.relationship_version, version)) {
        throw preloadRefusal(ErrorCode.SYNC_PRELOAD_SCOPE_NARROWED,
          'Preload scope narrowed since the first page; lock the cached partition', stale(['SCOPE_NARROWED']));
      }
      throw resyncRequired('Preload scope changed since the first page');
    }
    if (lease.state === 'EXPIRED') {
      throw preloadRefusal(ErrorCode.SYNC_LEASE_EXPIRED,
        'Authorization lease expired; lock the cached partition', stale(['LEASE_EXPIRED']));
    }
    if (lease.state === 'REVOKED') {
      throw preloadRefusal(ErrorCode.SYNC_LEASE_REVOKED,
        'Authorization lease was revoked; lock the cached partition', stale(['LEASE_REVOKED']));
    }
    if (position.lease_id !== lease.lease_id) {
      throw preloadRefusal(ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED,
        'The lease this cursor was issued under was replaced', stale(['CURSOR_GAP']));
    }
  }
}
