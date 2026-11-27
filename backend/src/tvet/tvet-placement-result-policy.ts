import { Injectable } from '@nestjs/common';

export type PlacementAppealOperation = 'open' | 'resolve';

export interface PlacementAppealPolicyQuery {
  tenantId: string;
  /** The placement's leaf school (ADR-006), derived server-side. */
  organizationId: string;
  placementId: string;
  /** The program the placement is enrolled in (the accreditor rule owner). */
  programId: string;
  resultVersionId: string;
  /** When the appealed version was published (server time). */
  publishedAt: Date;
  actorId: string;
}

/**
 * - admitted: the configured appeal policy admits this act now.
 * - unconfigured: no appeal policy (window, who may lodge, resolving
 *   authority) is configured for the programme/accreditor version.
 * - window_closed: a policy exists and its window has ended.
 */
export type PlacementAppealAdmission =
  | 'admitted'
  | 'unconfigured'
  | 'window_closed';

/**
 * Source of the per-institution/accreditor appeal policy (feature-92 OPEN
 * question 1: outcome/appeal policy is versioned data owned by the institution
 * and accreditor; proposed OWNER-TVET-001, not raised). Neither the feature
 * spec nor BLUEPRINT.md states an appeal window or resolving authority, so no
 * value is invented here.
 */
export abstract class PlacementAppealPolicySource {
  abstract admits(
    operation: PlacementAppealOperation,
    query: PlacementAppealPolicyQuery,
  ): Promise<PlacementAppealAdmission>;
}

/**
 * The only implementation on this branch: no appeal policy is configured, so
 * opening and resolving appeals are both refused (deny by default).
 */
@Injectable()
export class UnconfiguredPlacementAppealPolicySource extends PlacementAppealPolicySource {
  admits(): Promise<PlacementAppealAdmission> {
    return Promise.resolve('unconfigured');
  }
}
