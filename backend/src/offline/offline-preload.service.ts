import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  OFFLINE_RECOVERY_ISSUANCE,
  OfflineRecoveryIssuancePolicy,
} from './offline-recovery-issuance.helper';
import type { OfflineRecoveryIssuance } from './offline-recovery-issuance.helper';
import {
  loadPreloadCollections,
  truncatedPreloadCollections,
} from './offline-preload-collections.helper';
import {
  narrowPreloadScopeToAdmitted,
  resolveOfflinePreloadOrganizationScope,
  resolveOfflinePreloadTenant,
} from './offline-preload-scope.helper';
import { assertOfflinePreloadBundleListed } from './offline-preload-profile-gate.helper';
import {
  assertOfflineJourneyAdmitted,
  OfflineJourneyDescriptor,
  STAFF_PRELOAD_JOURNEY_DESCRIPTOR,
} from './offline-journey-descriptor';
import type { OfflinePreloadBundle } from './offline-preload.types';
import { describePreloadDataset } from './offline-preload-dataset.helper';

/**
 * Offline preload bundle consumed by the portal/PWA sync service
 * (apps/portal/src/lib/offline/sync-service.ts → preloadOfflineData()).
 *
 * Every query is tenant-scoped from the caller's JWT (never the client),
 * soft-deleted rows are excluded where the table supports it, and each
 * collection is capped so the bundle stays small on low-end 2GB / 3G
 * devices. Transactional collections (attendance) are date-windowed.
 *
 * Feature 57 FR-029 / FR-002: refused before any read while the release
 * profile does not list the bundle or its journey descriptor is incomplete;
 * the bundle carries its dataset descriptor (FR-001).
 * Feature 28 FR-001 / FR-003: the profile admission for `offline.preload` is
 * asserted before any domain read (RELEASE.OPERATION.DISABLED otherwise), and
 * the bundle is stamped with the profile id and generation in force.
 */

export type {
  PreloadStudent,
  PreloadClass,
  PreloadSubject,
  PreloadAttendance,
  PreloadMessage,
  OfflinePreloadBundle,
  OfflinePreloadProfileStamp,
} from './offline-preload.types';

@Injectable()
export class OfflinePreloadService {
  private readonly issuance: OfflineRecoveryIssuance;

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(OFFLINE_RECOVERY_ISSUANCE)
    issuance?: OfflineRecoveryIssuance,
  ) {
    // No provider means the default policy in force, which denies (fail closed).
    this.issuance = issuance ?? new OfflineRecoveryIssuancePolicy(prisma);
  }

  /** Listed, admitted, tenant- and school-scoped offline bundle. */
  async preload(
    userId: string,
    descriptor: OfflineJourneyDescriptor = STAFF_PRELOAD_JOURNEY_DESCRIPTOR,
  ): Promise<OfflinePreloadBundle> {
    assertOfflinePreloadBundleListed();
    assertOfflineJourneyAdmitted(descriptor);
    // Identity read only, then admission, before any role or domain read.
    const tenantId = await resolveOfflinePreloadTenant(this.prisma, userId);
    const ctx = await this.issuance.admit(tenantId, userId, 'offline.preload');
    const { profile_id, profile_generation } = ctx.stamp;
    if (!tenantId) {
      return {
        dataset: describePreloadDataset({
          scoped: false,
          observedAt: new Date(),
          truncated: [],
        }),
        profile_id,
        profile_generation,
        students: [],
        classes: [],
        subjects: [],
        attendance: [],
        messages: [],
      };
    }
    const organizationScope = narrowPreloadScopeToAdmitted(
      await resolveOfflinePreloadOrganizationScope(
        this.prisma,
        tenantId,
        userId,
      ),
      ctx.organizationIds,
    );

    const collections = await loadPreloadCollections(
      this.prisma,
      tenantId,
      userId,
      organizationScope,
    );
    const dataset = describePreloadDataset({
      scoped: true,
      observedAt: new Date(),
      truncated: truncatedPreloadCollections(collections),
    });
    return { dataset, profile_id, profile_generation, ...collections };
  }
}
