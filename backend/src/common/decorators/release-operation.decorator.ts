import { SetMetadata, type ExecutionContext } from '@nestjs/common';

/**
 * Binds a route to its ADR-007 operation-catalogue id (feature 08 FR-006,
 * BP-RELEASE-AC-001, INV-AUTHZ-028).
 *
 * In a release-restricted runtime a route is reachable only when it carries
 * this id AND the release authority admits that id for the verified caller
 * tenant and the deployed environment. A route without the decorator, or with
 * an id the catalogue, the active signed manifest or the profile does not
 * enable, is refused with the single registered disabled-operation response.
 * Carrying the decorator never admits anything by itself.
 *
 * Ids come from the operation catalogue (LB-09); none is assigned yet, so no
 * route may claim one until the catalogue is owner-approved.
 */
export const RELEASE_OPERATION_KEY = 'releaseOperationId';

/** Lower-case dotted/underscored catalogue id, at most 128 characters. */
export const RELEASE_OPERATION_ID_PATTERN = /^[a-z][a-z0-9_.:-]{0,127}$/;

export const ReleaseOperation = (catalogueOperationId: string) =>
  SetMetadata(RELEASE_OPERATION_KEY, catalogueOperationId);

/** True for a well-formed catalogue id; anything else is treated as absent. */
export function isWellFormedReleaseOperationId(
  value: unknown,
): value is string {
  return typeof value === 'string' && RELEASE_OPERATION_ID_PATTERN.test(value);
}

/**
 * Injection token for the per-operation admission step that
 * ReleaseAdmissionGuard delegates to. Kept here (not in the guard file) so the
 * blanket guard and the per-operation guard do not import each other.
 */
export const RELEASE_OPERATION_ADMITTER = Symbol('RELEASE_OPERATION_ADMITTER');

/**
 * Per-operation admission for a request already known to be in a
 * release-restricted runtime and not a marked probe. Resolves true only on an
 * explicit admit; every other outcome must throw the registered refusal.
 */
export interface ReleaseOperationAdmitter {
  admitRestricted(context: ExecutionContext): Promise<boolean>;
}
