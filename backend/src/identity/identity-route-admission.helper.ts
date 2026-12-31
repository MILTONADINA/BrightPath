import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { releaseTermAdmits } from '../release-authority/runtime-operation-admission.helper';
import type { ReleaseAdmissionSet } from '../release-authority/staging-boot-policy.loader';
import {
  assertRequirementAdmitted,
  immutableSet,
  type IdentityRequirementId,
} from './identity-requirement-gate';

/**
 * Feature-21 route gate (FR-005, FR-008) over the single runtime admission
 * term (INV-AUTHZ-190). The requirement counts as named by the profile only
 * when releaseTermAdmits says so: in a release-restricted runtime, the ADR-007
 * decision for this exact route; elsewhere, the startup staging admission set.
 * The register cells stay a deny-only term in every runtime, and a
 * release-restricted runtime applies no signed cell override (FR-008:
 * `PENDING` blocks activation).
 */
export function assertRouteRequirementAdmitted(
  requirement: IdentityRequirementId,
  release: Pick<ReleaseAdmissionSet, 'admitted' | 'cellOverrides'>,
  context: ExecutionContext | undefined,
): void {
  const named = releaseTermAdmits(context, () =>
    release.admitted.has(requirement),
  );
  assertRequirementAdmitted(
    requirement,
    immutableSet<IdentityRequirementId>(named ? [requirement] : []),
    isReleaseRestrictedRuntime(process.env) ? {} : release.cellOverrides,
  );
}

/** The handler's own context, for a route gate taken inside one of its branches. */
export const RouteContext = createParamDecorator(
  (_: unknown, context: ExecutionContext): ExecutionContext => context,
);
