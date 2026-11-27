import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PRELOAD_DATASET_ID } from '../offline/offline-preload-dataset.helper';
import type {
  PreloadDatasetDescriptor,
  PreloadLeaseSummary,
} from '../offline/offline-preload.types';
import { SyncPullCursorService } from './sync-pull-cursor.service';
import { SyncAuthorizationLeaseService } from './sync-authorization-lease.service';
import {
  SYNC_DATASET_COLLECTIONS,
  type SyncDatasetCollection,
} from './sync-dataset-page.helper';
import {
  assertPreloadDatasetAdmitted,
  resolveSchoolRelationship,
} from './sync-dataset-preload.helper';
import { preloadPage } from './sync-dataset-preload-page.helper';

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
  Object.fromEntries(
    SYNC_DATASET_COLLECTIONS.map((c) => [c, []]),
  ) as unknown as SyncDatasetPreloadPage['collections'];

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
    return preloadPage(
      this.prisma,
      this.cursors,
      this.leases,
      emptyCollections,
      req,
      now,
    );
  }

  /** POST /sync/leases/:leaseId/renew: online-only, server clock, monotonic. */
  async renewLease(
    leaseId: string,
    principalId: string,
    tenantId: string,
    schoolId: string,
    now: Date,
  ): Promise<PreloadLeaseSummary> {
    assertPreloadDatasetAdmitted(PRELOAD_DATASET_ID);
    const version = await resolveSchoolRelationship(
      this.prisma,
      tenantId,
      principalId,
      schoolId,
    );
    return this.leases.renew(
      leaseId,
      { principalId, tenantId, schoolId, datasetId: PRELOAD_DATASET_ID },
      version,
      now,
    );
  }
}
