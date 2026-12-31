import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  OfflineBoundaryProfile,
  OfflineSurface,
} from '../common/graph-offline-boundaries-policy.helper';
import {
  nativeOfflineOperationIds,
  pwaRegistrationAllowed,
} from '../common/graph-offline-boundaries-journeys.helper';
import {
  OfflineBoundariesJourneyDto,
  OfflineBoundariesManifestDto,
} from './dto/offline-boundaries.dto';

/** Lists are bounded: a surface never declares more than 100 journeys (API conventions). */
export const OFFLINE_BOUNDARY_MAX_JOURNEYS = 100;

/**
 * (journey_id, catalogue_operation_id) pairs the compiled profile admits for a
 * surface. A projection row outside this set is ignored: the database
 * projection can never widen the signed/compiled profile.
 */
export function admittedBoundaryKeys(
  surface: OfflineSurface,
  profile: OfflineBoundaryProfile,
): Set<string> {
  const keys = new Set<string>();
  if (surface === 'portal') {
    for (const a of profile.portalCustodyApprovals) {
      keys.add(`${a.workflowId}|*|${a.dataClass}`);
    }
  } else if (surface === 'pwa' && pwaRegistrationAllowed(profile)) {
    for (const j of profile.pwaJourneys) keys.add(`${j.journeyId}|*|*`);
  } else if (surface === 'native') {
    for (const op of profile.nativeOperations) {
      keys.add(`*|${op.catalogueOperationId}|*`);
    }
  }
  return keys;
}

function rowAdmitted(
  row: OfflineBoundariesJourneyDto,
  keys: Set<string>,
): boolean {
  return (
    keys.has(`${row.journey_id}|*|${row.custody_class}`) ||
    keys.has(`${row.journey_id}|*|*`) ||
    keys.has(`*|${row.catalogue_operation_id}|*`)
  );
}

/** FR-010 / FR-011: an offline operation answers the registered disabled code before any domain read. */
export function assertOfflineOperationAdmitted(
  admitted: boolean,
  operation: string,
): void {
  if (admitted) return;
  throw new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not enabled in the current release.',
    { operation },
  );
}

/** PWA install recording is admitted only when PWA mode is on with an admitted journey. */
export function assertPwaInstallAdmitted(
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): void {
  assertOfflineOperationAdmitted(
    pwaRegistrationAllowed(profile),
    'offline.pwa.install.record',
  );
}

/** Preload serves only admitted-journey resources; with none admitted it is disabled. */
export function assertPreloadAdmitted(
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): void {
  const admitted =
    pwaRegistrationAllowed(profile) ||
    nativeOfflineOperationIds(profile).length > 0;
  assertOfflineOperationAdmitted(admitted, 'offline.preload.read');
}

export type OfflinePackOperation =
  'offline.packs.list' | 'offline.packs.create' | 'offline.packs.download';

/**
 * FR-010 / API Requirements: offline content packs (list, create, download)
 * exist only to feed an admitted offline journey. They are admitted only while
 * a PWA journey or a native offline operation is admitted by the compiled
 * profile; in FIRST_SCHOOL_PORTAL_V1 every pack route is disabled. Called
 * before any read or write, like the PWA install gate.
 */
export function assertOfflinePacksAdmitted(
  operation: OfflinePackOperation,
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
): void {
  const admitted =
    pwaRegistrationAllowed(profile) ||
    nativeOfflineOperationIds(profile).length > 0;
  assertOfflineOperationAdmitted(admitted, operation);
}

/**
 * Reads the control-plane `surface_offline_boundary` projection for the
 * compiled profile. Closed control-plane class (INV-AUTHZ-028): no tenant or
 * school data, server-derived profile id, never caller-selected.
 */
@Injectable()
export class OfflineBoundariesHelper {
  constructor(private readonly prisma: PrismaService) {}

  /** J166/A5: no caller can supply retention or lawful-basis values to bypass counsel. */
  publish(): never {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'Not available: offline-boundary retention and lawful basis await counsel.',
      {
        operation: 'offline.boundary.publish',
        reason: 'COUNSEL_POLICY_REQUIRED',
      },
    );
  }

  async manifest(
    surface: OfflineSurface,
    now: Date,
    profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  ): Promise<OfflineBoundariesManifestDto> {
    const keys = admittedBoundaryKeys(surface, profile);
    const journeys =
      keys.size === 0
        ? []
        : await this.projection(surface, now, profile.profileId);
    const admitted = journeys.filter((row) => rowAdmitted(row, keys));
    const marketingAssets =
      surface === 'marketing' ? profile.marketingAssetManifest.length : 0;
    return {
      profile_id: profile.profileId,
      surface,
      pwa_mode: profile.pwaMode,
      retains_nothing: admitted.length === 0 && marketingAssets === 0,
      journeys: admitted,
    };
  }

  private async projection(
    surface: OfflineSurface,
    now: Date,
    profileId: string,
  ): Promise<OfflineBoundariesJourneyDto[]> {
    const rows = await this.prisma.surface_offline_boundary.findMany({
      where: {
        profile_id: profileId,
        surface,
        effective_from: { lte: now },
        OR: [{ effective_to: null }, { effective_to: { gt: now } }],
      },
      orderBy: [{ journey_id: 'asc' }, { catalogue_operation_id: 'asc' }],
      take: OFFLINE_BOUNDARY_MAX_JOURNEYS,
      select: {
        journey_id: true,
        catalogue_operation_id: true,
        custody_class: true,
        retention_rule: true,
        purge_rule: true,
      },
    });
    return rows;
  }
}
