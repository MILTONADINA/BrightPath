import type { ActivationRecord } from './profile-selection';

/** INV-AUTHZ-032 — typed stage-one release decisions. */
export type ReleaseDenialReason =
  | 'CATALOGUE_CORRUPT'
  | 'OPERATION_NOT_CATALOGUED'
  | 'ACTIVATION_LOCKED'
  | 'DEPLOYMENT_IDENTITY_UNAVAILABLE'
  | 'TRUST_ROOT_UNAVAILABLE'
  | 'TRUST_ROOT_INVALID'
  | 'CONTROL_PLANE_OPERATION'
  | 'CONTROL_PLANE_UNAVAILABLE'
  | 'CONTROL_PLANE_INADMISSIBLE'
  | 'NO_SELECTABLE_PROFILE'
  | 'AMBIGUOUS_PROFILE'
  | 'OPERATION_NOT_ENABLED'
  | 'REQUIRES_PRINCIPAL_SCOPE'
  | 'FENCE_STALE'
  | 'RELEASE_SOURCE_FAILED';

export type ReleaseDecision =
  | {
      readonly admitted: true;
      readonly operationId: string;
      readonly manifestDigest: string;
      readonly generation: number;
    }
  | { readonly admitted: false; readonly reason: ReleaseDenialReason };

/** The profile stage one selects for the deployment's publication context. */
export interface PublicationProfile {
  readonly record: ActivationRecord;
  readonly generation: number;
  readonly stagedLive: boolean;
  readonly controlPlane: ReadonlySet<string>;
}
