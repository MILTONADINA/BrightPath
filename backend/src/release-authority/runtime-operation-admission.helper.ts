/**
 * INV-AUTHZ-190: the ONE answer a controller- or helper-level release gate
 * gives to "is this operation admitted in this runtime".
 *
 * Release-restricted runtime (isReleaseRestrictedRuntime): the signed ADR-007
 * manifest is the only admission authority (ADR-007 sections 2a and 7,
 * INV-AUTHZ-043). ReleaseAdmissionGuard has already attached its decision to
 * the request; the operation is admitted here only when that decision names
 * this request's own compiled route. A per-feature list (the staging
 * RELEASE_ADMISSION_SET, which a restricted runtime never loads, or a static
 * `admitted` flag) is NOT consulted by this term: it cannot enable an
 * operation the manifest does not admit. Stage two (exact cohort
 * manifest, scope and fence) stays with the ADR-007 gate and fence
 * interceptor.
 *
 * Any other runtime (explicit development/test, including the staging boot
 * policy `bp.boot-policy.staging.v1`): the caller's legacy term alone,
 * unchanged.
 *
 * Register-cell dispositions (a PENDING global-acceptance cell) are a
 * separate, deny-only term that callers keep; this helper never discharges
 * one. No other static list or flag may hold an operation back: withholding
 * an operation from every release is the release catalogue's `deny_only`
 * entry (release-catalogue-withheld.helper.ts; CTO ruling 2026-12-18).
 */
import type { ExecutionContext } from '@nestjs/common';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import {
  RELEASE_AUTHORITY_ADMISSION,
  catalogueOperationIdForRoute,
  type ReleaseAuthorityAdmission,
} from './release-authority-gate.helper';

export interface RouteAdmissionRequest {
  method?: unknown;
  route?: { path?: unknown };
  [RELEASE_AUTHORITY_ADMISSION]?: ReleaseAuthorityAdmission;
}

/** True only when the ADR-007 decision on the request names this request's own route. */
export function manifestAdmitsRoute(
  request: RouteAdmissionRequest | undefined,
): boolean {
  if (!request) return false;
  const routeId = catalogueOperationIdForRoute(
    request.method,
    request.route?.path,
  );
  const decision = request[RELEASE_AUTHORITY_ADMISSION];
  return routeId !== null && decision?.operation_id === routeId;
}

/**
 * The single runtime admission term. `legacyTerm` is evaluated only outside a
 * release-restricted runtime; the request is read only inside one.
 */
export function releaseTermAdmits(
  context: ExecutionContext | undefined,
  legacyTerm: () => boolean,
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  if (!isReleaseRestrictedRuntime(env)) return legacyTerm();
  return manifestAdmitsRoute(
    context?.switchToHttp().getRequest<RouteAdmissionRequest>(),
  );
}
