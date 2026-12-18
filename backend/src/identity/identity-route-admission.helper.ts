import type { ExecutionContext } from '@nestjs/common';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import {
  releaseRequestAdmits,
  releaseTermAdmits,
  stagingListNames,
  type AdmissionRequest,
} from '../release-authority/runtime-operation-admission.helper';
import type { ReleaseAdmissionSet } from '../release-authority/staging-boot-policy.loader';
import {
  assertRequirementAdmitted,
  IDENTITY_REQUIREMENT_IDS,
  immutableSet,
  type CellOverrides,
  type IdentityRequirementId,
} from './identity-requirement-gate';

export type IdentityReleaseList = Pick<
  ReleaseAdmissionSet,
  'admitted' | 'cellOverrides'
>;

/**
 * Feature-21 route gate (FR-005, FR-008) over the single runtime admission
 * term (INV-AUTHZ-190). The requirement counts as named by the profile only
 * when releaseRequestAdmits says so: in a release-restricted runtime, the
 * ADR-007 decision for this exact route; elsewhere, the startup staging
 * admission set. The register cells stay a deny-only term in every runtime,
 * and a release-restricted runtime applies no signed cell override (FR-008:
 * `PENDING` blocks activation).
 */
export function assertRouteRequirementAdmitted(
  requirement: IdentityRequirementId,
  release: IdentityReleaseList,
  context: ExecutionContext | undefined,
): void {
  assertNamedRequirement(
    requirement,
    release,
    releaseTermAdmits(context, () => stagingListNames(release, requirement)),
  );
}

/** The same gate for a service or handler that holds the request. */
export function assertRequestRequirementAdmitted(
  requirement: IdentityRequirementId,
  release: IdentityReleaseList,
  request: AdmissionRequest | undefined,
): void {
  assertNamedRequirement(
    requirement,
    release,
    releaseRequestAdmits(request, () => stagingListNames(release, requirement)),
  );
}

/** The register cells (deny-only) over the admission term's answer. */
function assertNamedRequirement(
  requirement: IdentityRequirementId,
  release: IdentityReleaseList,
  named: boolean,
): void {
  assertRequirementAdmitted(
    requirement,
    immutableSet<IdentityRequirementId>(named ? [requirement] : []),
    identityCellOverrides(release),
  );
}

/**
 * The requirement rows a request may use, for gates that resolve the row late
 * (a relationship purpose): in a release-restricted runtime every row when the
 * ADR-007 decision names this route, else none; elsewhere the staging list.
 * The register cells are still applied by the caller (deny-only).
 */
export function requestNamedRequirements(
  release: IdentityReleaseList,
  request: AdmissionRequest | undefined,
): ReadonlySet<IdentityRequirementId> {
  return immutableSet<IdentityRequirementId>(
    IDENTITY_REQUIREMENT_IDS.filter((id) =>
      releaseRequestAdmits(request, () => stagingListNames(release, id)),
    ),
  );
}

/** Signed cell overrides apply only outside a release-restricted runtime. */
export function identityCellOverrides(
  release: IdentityReleaseList,
): CellOverrides {
  return isReleaseRestrictedRuntime(process.env) ? {} : release.cellOverrides;
}
