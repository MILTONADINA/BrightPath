import {
  ACTIVE_RELEASE_PROFILE,
  admitOperation,
  findBinding,
  type ReleaseProfileSnapshot,
} from '../subscriptions/release/release-operation-catalogue';
import {
  evaluatePermissionCheck,
  type PermissionCheckRequest,
} from './permission-check.policy';

/**
 * Feature 93 (US-93.1, FR-001, FR-002) - release-aware permission preflight.
 *
 * evaluatePermissionCheck() lets PERMISSION_ADMIN_ROLES do "everything", so a
 * role label alone would answer `allowed: true` for an account-link or
 * release-control operation that no release profile admits. A role, plan
 * string or family label never creates release authority: when the request
 * names an exact catalogue_operation_id (as action or entityType), that
 * operation must first be admitted by the active release profile; only then
 * does the ordinary role policy decide. Requests that name no catalogued
 * operation are answered by evaluatePermissionCheck() unchanged.
 *
 * Pure: no I/O. AuthController.checkPermission is wired to this function by
 * the integrator (see the s93-coverage-map-anchors wiring note).
 */
export function catalogueOperationOf(
  request: PermissionCheckRequest,
): string | null {
  for (const candidate of [request.action, request.entityType]) {
    if (candidate && findBinding(candidate)) return candidate;
  }
  return null;
}

export function evaluateReleaseAwarePermissionCheck(
  roles: readonly string[],
  request: PermissionCheckRequest,
  profile: ReleaseProfileSnapshot = ACTIVE_RELEASE_PROFILE,
): boolean {
  const operationId = catalogueOperationOf(request);
  if (operationId && !admitOperation(operationId, profile).admitted) {
    return false;
  }
  return evaluatePermissionCheck(roles, request);
}
