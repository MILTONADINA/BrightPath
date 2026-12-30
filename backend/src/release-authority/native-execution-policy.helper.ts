/** INV-SEC-257/258: native installation is a closed adapter, not activation. */
import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { AuthorizationSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { isRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { decideMfaPolicy } from '../auth/mfa-policy.guard';
import { elevationPurposeFor } from '../auth/web-credentials/elevation-purpose-routes';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { isReadonlyArray } from '../common/readonly-array.helper';

/**
 * The modelled BUSINESS_HTTP subset of flutter-release-calls.json. A new call
 * or catalogue entry cannot silently grow native authority. The census test
 * joins these exact ids to current Flutter sources and the typed catalogue.
 * Uncatalogued/public/generic-sync calls still have no native adapter.
 */
export const NATIVE_V1_OPERATION_IDS: ReadonlySet<string> = new Set([
  'backend:GET /api/v1/timetables/current',
  'backend:POST /api/v1/attendance/configured-sessions',
  'backend:POST /api/v1/attendance/configured-sessions/:id/commits',
  'backend:POST /api/v1/attendance/commits/:id/corrections',
  // Batch 81 wave 3 (ce1c10935a): the three catalogued attendance reads the
  // Flutter census lists as PROFILE_REQUIRED — attendance.commit.read,
  // attendance.session.roster and attendance.policy.current. Appended last so
  // the set's first member (the step-up proofs read it) never moves.
  'backend:GET /api/v1/attendance/configured-sessions/:id/commit',
  'backend:GET /api/v1/attendance/configured-sessions/:id/roster',
  'backend:GET /api/v1/attendance/policies/current',
]);

/**
 * Purpose-bound elevation is BFF custody/generation-bound. Provider aal2 alone
 * is NOT an equivalent proof of password + TOTP for one purpose. Until a native
 * equivalent exists, refuse these operations even if a signed profile lists
 * BEARER. RecentReauthGuard's older purpose-free native proof is not substituted.
 */
export function nativeStepUpUnavailable(
  controller: unknown,
  handler: CallableFunction,
): boolean {
  const controllerName =
    typeof controller === 'function' ? controller.name : undefined;
  if (elevationPurposeFor(controllerName, handler.name) !== null) return true;
  const handlerGuards: unknown = Reflect.getMetadata(GUARDS_METADATA, handler);
  const controllerGuards: unknown =
    typeof controller === 'function'
      ? Reflect.getMetadata(GUARDS_METADATA, controller)
      : undefined;
  return [handlerGuards, controllerGuards].some(
    (guards) =>
      guards !== undefined &&
      (!isReadonlyArray(guards) || guards.includes(RecentReauthGuard)),
  );
}

export function nativeExecutionPermitted(
  operationId: string,
  principal: AuthorizationSnapshot,
  controller: unknown,
  handler: CallableFunction,
): boolean {
  if (!NATIVE_V1_OPERATION_IDS.has(operationId)) return false;
  // sessionRevoked includes exact native logout, device/session cutoff and
  // logout-all. Core account revocation is checked by the shared resolver.
  if (!isRequestSnapshot(principal) || principal.sessionRevoked) return false;
  if (nativeStepUpUnavailable(controller, handler)) return false;
  // The same live provider-owned elevation and 15-minute recency reader used
  // by MfaPolicyGuard/BFF. No JWT aal claim or local biometric is consulted.
  return decideMfaPolicy(principal, undefined, undefined) === 'allow';
}
