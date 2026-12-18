import type { ExecutionContext } from '@nestjs/common';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import {
  manifestAdmitsRoute,
  releasePurposeTermAdmits,
  releaseRequestAdmits,
  releaseTermAdmits,
  stagingListNames,
  type AdmissionRequest,
  type RouteAdmissionRequest,
} from '../release-authority/runtime-operation-admission.helper';
import { catalogueOperationIdForRoute } from '../release-authority/release-authority-gate.helper';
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

/**
 * INV-AUTHZ-355: the gate for ONE purpose of a purpose-multiplexed route. In a
 * release-restricted runtime the requirement is named only when the purpose
 * resolves to a single-purpose catalogue operation of this route with this
 * row (PURPOSE_MULTIPLEXED_ROUTES) and the ADR-007 decision names it; any
 * other purpose is refused. Elsewhere, the staging list. The register cells
 * stay deny-only in every runtime.
 */
export function assertPurposeRequirementAdmitted(
  requirement: IdentityRequirementId,
  release: IdentityReleaseList,
  context: ExecutionContext | undefined,
  purposeOf: (request: { body?: unknown }) => unknown,
): void {
  assertNamedRequirement(
    requirement,
    release,
    releasePurposeTermAdmits(context, purposeOf, requirement, () =>
      stagingListNames(release, requirement),
    ),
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
 * The identity requirement rows each compiled route serves on its own, keyed
 * by catalogue operation id. A release-restricted runtime names a row for a
 * late-resolved gate (a relationship purpose, a guardian-invitation re-check)
 * only when the ADR-007 decision names this request's route AND that route
 * declares the row here: a decision for one route never names another route's
 * rows. A purpose-multiplexed route (PURPOSE_MULTIPLEXED_ROUTES: relationships
 * establish/transition/revoke/list, my learners, identity invitations issue/
 * accept/reissue) declares NO row here: manifestAdmitsRoute never admits it as
 * a whole, and only a purpose listed there is admitted, per purpose
 * (assertPurposeRequirementAdmitted; CTO ruling Q1, INV-AUTHZ-355).
 */
export const IDENTITY_ROUTE_ROWS: Readonly<
  Record<string, readonly IdentityRequirementId[]>
> = Object.freeze({
  'backend:GET /api/v1/relationships/me/obligations': Object.freeze([
    'BP-PAYER-LINK-001',
  ] as const),
});

/** The rows the request's own compiled route declares (empty when none). */
export function routeDeclaredRows(
  request: AdmissionRequest | undefined,
): readonly IdentityRequirementId[] {
  if (!request) return [];
  const { method, route } = request as RouteAdmissionRequest;
  const id = catalogueOperationIdForRoute(method, route?.path);
  return (id !== null && IDENTITY_ROUTE_ROWS[id]) || [];
}

/**
 * The requirement rows a request may use, for gates that resolve the row late
 * (a relationship purpose): in a release-restricted runtime only the rows the
 * request's own route declares (IDENTITY_ROUTE_ROWS), and only when the
 * ADR-007 decision names that route; elsewhere the staging list. The register
 * cells are still applied by the caller (deny-only).
 */
export function requestNamedRequirements(
  release: IdentityReleaseList,
  request: AdmissionRequest | undefined,
): ReadonlySet<IdentityRequirementId> {
  if (isReleaseRestrictedRuntime(process.env)) {
    return immutableSet<IdentityRequirementId>(
      manifestAdmitsRoute(request) ? routeDeclaredRows(request) : [],
    );
  }
  return immutableSet<IdentityRequirementId>(
    IDENTITY_REQUIREMENT_IDS.filter((id) => stagingListNames(release, id)),
  );
}

/** Signed cell overrides apply only outside a release-restricted runtime. */
export function identityCellOverrides(
  release: IdentityReleaseList,
): CellOverrides {
  return isReleaseRestrictedRuntime(process.env) ? {} : release.cellOverrides;
}
