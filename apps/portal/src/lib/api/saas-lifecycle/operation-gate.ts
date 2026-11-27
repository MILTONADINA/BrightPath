/**
 * Feature 93 presentation gate (FR-002, FR-003, US-93.2).
 *
 * The server (ReleaseOperationGuard / ReleaseAdmissionGuard) is the only
 * authority. This gate only decides whether the portal SHOWS a control: a
 * control renders when the server listed its exact catalogue operation id in
 * `admitted_operations`. Anything else - a missing list, a family label such
 * as "saas", a plan string, a role name or a feature flag - means the control
 * is absent (not greyed).
 */

import { SAAS_OPERATION } from './types';

/**
 * Prototype routes that no portal surface may advertise, whatever any list
 * says, until an approved profile and a regenerated contract replace them
 * (BP-BLUEPRINT-0488-001). The replacement cancel route is
 * POST /subscription/cancellations (saas.subscription.cancel).
 */
export const PROTOTYPE_OPERATIONS: readonly string[] = Object.freeze([
  SAAS_OPERATION.subscriptionCreate,
  SAAS_OPERATION.subscriptionCancelLegacy,
]);

/** Exact-id match only. Prefixes, wildcards and family labels never match. */
export function isOperationAdmitted(
  admitted: readonly string[] | null | undefined,
  operationId: string,
): boolean {
  if (!Array.isArray(admitted) || operationId.length === 0) return false;
  if (PROTOTYPE_OPERATIONS.includes(operationId)) return false;
  return admitted.some((entry) => typeof entry === 'string' && entry === operationId);
}

/** Thrown by a client function whose operation is not admitted; no request is sent. */
export class SaasOperationUnavailableError extends Error {
  readonly code = 'RELEASE.OPERATION.DISABLED';

  constructor(readonly operationId: string) {
    super('This feature is not available.');
    this.name = 'SaasOperationUnavailableError';
  }
}

export function assertOperationAdmitted(
  admitted: readonly string[] | null | undefined,
  operationId: string,
): void {
  if (!isOperationAdmitted(admitted, operationId)) {
    throw new SaasOperationUnavailableError(operationId);
  }
}
