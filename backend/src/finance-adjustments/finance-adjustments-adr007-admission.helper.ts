/**
 * Feature-18 admission term in a release-restricted runtime.
 *
 * There the staging-only RELEASE_ADMISSION_SET is not the authority
 * (INV-AUTHZ-045: "This staging-only extension is not a weaker path through
 * the production policy ... Every release-restricted runtime MUST refuse a
 * staging boot policy"; feature-18 Rollout: "activation is the ADR-007
 * runtime envelope plus the owner's trust decisions"). The admission term is
 * the ADR-007 decision ReleaseAdmissionGuard already attached to this request
 * for exactly this operation's route; stage two (exact cohort manifest, scope
 * and fence) stays with the ADR-007 gate and fence interceptor.
 *
 * Only that term is replaced. The register cells are read with no signed
 * override (a PENDING cell is resolved in the register, never overridden in
 * production; FR-008 "`PENDING` blocks activation"), and the caller keeps
 * the FR-028 legacy-writer precondition, so both stay deny-only checks.
 */
import {
  RELEASE_AUTHORITY_ADMISSION,
  catalogueOperationIdForRoute,
  type ReleaseAuthorityAdmission,
} from '../release-authority/release-authority-gate.helper';
import { manifestAdmitsRoute } from '../release-authority/runtime-operation-admission.helper';
import { immutableSet } from '../identity/identity-requirement-gate';
import {
  findFinanceAdjustmentsOperation,
  type FinanceAdjustmentsOperation,
} from './finance-adjustments.catalogue';

export interface Adr007FinanceRequest {
  method?: unknown;
  route?: { path?: unknown };
  [RELEASE_AUTHORITY_ADMISSION]?: ReleaseAuthorityAdmission;
}

/**
 * The operation resolved with its row admitted ONLY when the ADR-007 decision
 * on the request names this operation's own binding; otherwise undefined.
 */
export function adr007AdmittedFinanceOperation(
  id: string | undefined,
  request: Adr007FinanceRequest,
): FinanceAdjustmentsOperation | undefined {
  const declared = id ? findFinanceAdjustmentsOperation(id) : undefined;
  if (!declared) return undefined;
  // INV-AUTHZ-190: the single runtime admission term.
  if (!manifestAdmitsRoute(request)) return undefined;
  const routeId = catalogueOperationIdForRoute(
    request.method,
    request.route?.path,
  );
  if (routeId !== `backend:${declared.method} /api/v1${declared.path}`)
    return undefined;
  return findFinanceAdjustmentsOperation(declared.id, {
    admitted: immutableSet([declared.row]),
    cellOverrides: Object.freeze({}),
  });
}
