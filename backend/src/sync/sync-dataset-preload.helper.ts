import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';
import { OFFLINE_PRELOAD_ROLES } from '../offline/offline-preload-scope.helper';
import {
  assertOfflineJourneyAdmitted,
  STAFF_PRELOAD_JOURNEY_DESCRIPTOR,
} from '../offline/offline-journey-descriptor';
import {
  PRELOAD_DATASET_ID,
  PRELOAD_DATASET_MAX_BYTES,
  PRELOAD_DATASET_ROW_CAPS,
  PRELOAD_DATASET_SCHEMA_VERSION,
  describePreloadDataset,
} from '../offline/offline-preload-dataset.helper';
import type {
  PreloadDatasetDescriptor,
  PreloadDatasetReason,
  PreloadLeaseSummary,
} from '../offline/offline-preload.types';
import {
  SYNC_OFFLINE_RELEASE_PROFILE,
  isDatasetListed,
} from './sync-offline-profile';
import { relationshipVersion } from './sync-authorization-lease.policy';
import type { SyncPullBinding } from './sync-pull-cursor.service';
import type { SyncDatasetCollection } from './sync-dataset-page.helper';

/** Signed keyset position carried between preload pages (US-57.1). */
export interface SyncPreloadPosition {
  lease_id: string | null;
  source_version: string;
  relationship_version: string;
  observed_at: string;
  attendance_since: string;
  limit: number;
  page: number;
  page_count: number;
  after: Partial<Record<SyncDatasetCollection, string>>;
  done: SyncDatasetCollection[];
}

/**
 * Admission before any domain read: the dataset id is in the closed list
 * (404), the release profile lists it (403 SYNC.DATASET.NOT_LISTED) and its
 * journey descriptor is complete (503 OFFLINE.JOURNEY_NOT_ADMITTED).
 */
export function assertPreloadDatasetAdmitted(datasetId: string): void {
  if (datasetId !== PRELOAD_DATASET_ID) {
    throw new NotFoundException('Dataset not found');
  }
  if (!isDatasetListed(SYNC_OFFLINE_RELEASE_PROFILE, datasetId)) {
    throw new DomainException(
      ErrorCode.SYNC_DATASET_NOT_LISTED,
      'This dataset is not listed by the offline release profile',
    );
  }
  assertOfflineJourneyAdmitted(STAFF_PRELOAD_JOURNEY_DESCRIPTOR);
}

/**
 * The principal's relationship version in one school: the sorted preload
 * roles effective there, or null when none remains (scope revoked). A school
 * outside the caller's tenant is the same 404 as an unknown one.
 */
export async function resolveSchoolRelationship(
  prisma: PrismaService,
  tenantId: string,
  principalId: string,
  schoolId: string,
): Promise<string | null> {
  const school = await prisma.organizations.findFirst({
    where: { id: schoolId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!school) throw new NotFoundException('Record not found');
  const rows = await resolveActorRoleRows(prisma, tenantId, principalId);
  const roles = rolesEffectiveInOrganization(
    roleRowsAuthorizingCapabilities(rows, OFFLINE_PRELOAD_ROLES),
    schoolId,
  );
  return roles.length > 0 ? relationshipVersion(roles) : null;
}

export function preloadBinding(
  principalId: string,
  tenantId: string,
  schoolId: string,
  datasetId: string,
): SyncPullBinding {
  return {
    principal: principalId,
    tenant: tenantId,
    school: `school:${schoolId}`,
    dataset: datasetId,
    schemaVersion: PRELOAD_DATASET_SCHEMA_VERSION,
  };
}

export function preloadCapacity() {
  return {
    max_rows: { ...PRELOAD_DATASET_ROW_CAPS } as Record<string, number>,
    max_bytes: PRELOAD_DATASET_MAX_BYTES,
  };
}

export interface PreloadDescribeInput {
  observedAt: Date;
  sourceVersion: string | null;
  pageCount: number;
  morePages: boolean;
  lease: PreloadLeaseSummary;
  observed?: PreloadDatasetReason[];
  truncated?: string[];
}

export function describeSyncPreload(
  input: PreloadDescribeInput,
): PreloadDatasetDescriptor {
  return describePreloadDataset({
    scoped: true,
    observedAt: input.observedAt,
    truncated: input.truncated ?? [],
    sourceVersion: input.sourceVersion,
    pageCount: input.pageCount,
    morePages: input.morePages,
    capacity: preloadCapacity(),
    revocationPolicy: STAFF_PRELOAD_JOURNEY_DESCRIPTOR.revocation_policy,
    lease: input.lease,
    observed: input.observed,
  });
}

/** A coded refusal that still labels the dataset (STALE or UNAVAILABLE). */
export function preloadRefusal(
  code: ErrorCode,
  message: string,
  dataset: PreloadDatasetDescriptor,
): DomainException {
  return new DomainException(code, message, { dataset });
}

export function resyncRequired(message: string): DomainException {
  return new DomainException(
    ErrorCode.SYNC_CURSOR_RESYNC_REQUIRED,
    `${message}; preload the dataset again from its first page`,
    { resync: 'FULL' },
  );
}
