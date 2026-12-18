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
 * `admitted` flag) is NOT consulted: it can neither enable an operation the
 * manifest does not admit nor veto one it does. Stage two (exact cohort
 * manifest, scope and fence) stays with the ADR-007 gate and fence
 * interceptor.
 *
 * Any other runtime (explicit development/test, including the staging boot
 * policy `bp.boot-policy.staging.v1`): the caller's legacy term alone,
 * unchanged.
 *
 * Register-cell dispositions (a PENDING global-acceptance cell) are a
 * separate, deny-only term that callers keep in every runtime; this helper
 * never discharges one.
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

/**
 * Any request object a handler or service holds (an application request type
 * need not declare the router's fields); read only as RouteAdmissionRequest.
 */
export type AdmissionRequest = RouteAdmissionRequest | object;

/** True only when the ADR-007 decision on the request names this request's own route. */
export function manifestAdmitsRoute(
  admissionRequest: AdmissionRequest | undefined,
): boolean {
  if (!admissionRequest) return false;
  const request = admissionRequest as RouteAdmissionRequest;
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

/**
 * The same term for a service or handler that holds the request rather than
 * an ExecutionContext. A caller with no request is refused in a
 * release-restricted runtime (fail closed).
 */
export function releaseRequestAdmits(
  request: AdmissionRequest | undefined,
  legacyTerm: () => boolean,
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  if (!isReleaseRestrictedRuntime(env)) return legacyTerm();
  return manifestAdmitsRoute(request);
}

/** The startup staging admission list, as RELEASE_ADMISSION_SET carries it. */
export interface StagingAdmissionList {
  readonly admitted: ReadonlySet<string>;
}

/**
 * The ONLY reader of the staging admission list (INV-AUTHZ-190 census:
 * manifest-admission-census.inv-authz-190.spec.ts). True when the list names
 * `id`. A release-restricted runtime never loads the list, and this answers
 * false there whatever it holds, so the list can never enable an operation in
 * a deployment. Callers use it as (or inside) a legacy term only.
 */
export function stagingListNames(
  list: StagingAdmissionList,
  id: string,
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  if (isReleaseRestrictedRuntime(env)) return false;
  return list.admitted.has(id);
}

/** The ids the staging list names; empty in a release-restricted runtime. */
export function stagingListEntries<T extends string>(
  list: { readonly admitted: ReadonlySet<T> },
  env: Readonly<Record<string, string | undefined>> = process.env,
): readonly T[] {
  if (isReleaseRestrictedRuntime(env)) return [];
  return [...list.admitted];
}
