import { Injectable } from '@nestjs/common';

/**
 * Offline bounds for learner log authoring (feature-92 open question 4,
 * OWNER-UX-001-BUDGETS: DECIDED-PENDING-EVIDENCE). No number is approved:
 * values are frozen only from measurement on the named low-end Android phone.
 * Every field is required once a profile supplies bounds; this file invents
 * none.
 */
export interface PlacementOfflineBounds {
  /** Maximum offline-origin entries accepted per device for one placement. */
  maxEntriesPerDevice: number;
  /** Maximum age (server time minus client authored time), in seconds. */
  maxEntryAgeSeconds: number;
  /** Maximum UTF-8 bytes of the entry's canonical content. */
  maxContentBytes: number;
}

export interface PlacementOfflineBoundsQuery {
  tenantId: string;
  organizationId: string;
  placementId: string;
}

/**
 * Source of approved offline bounds. The only implementation provided reports
 * none, so offline-origin acceptance is refused with
 * PLACEMENT.OFFLINE.BOUNDS_UNDECIDED even when the capability is granted.
 */
export abstract class PlacementOfflineBoundsSource {
  abstract bounds(
    query: PlacementOfflineBoundsQuery,
  ): Promise<PlacementOfflineBounds | null>;
}

@Injectable()
export class UndecidedPlacementOfflineBoundsSource extends PlacementOfflineBoundsSource {
  bounds(): Promise<PlacementOfflineBounds | null> {
    return Promise.resolve(null);
  }
}
