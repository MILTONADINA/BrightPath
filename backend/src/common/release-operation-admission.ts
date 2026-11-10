/**
 * Fail-closed release admission decision (feature 08 FR-006, BP-RELEASE-AC-001,
 * INV-AUTHZ-028; registered responses per O-53-4 / DC-5).
 *
 * An operation is reachable only when ALL of these agree: an ACTIVE verified
 * manifest exists for the runtime environment, the operation catalogue lists the
 * operation, the manifest enables it and the profile row enables it. Anything
 * missing answers a refusal; nothing defaults to admitted. This is the pure
 * decision the runtime envelope (the ReleaseAdmissionGuard successor declared by
 * the surface-contract features) consumes; it does not wire itself into routing.
 */

export type ReleaseAdmissionDecision =
  | { admitted: true }
  | { admitted: false; code: 'RELEASE.OPERATION.DISABLED'; status: 404 }
  | { admitted: false; code: 'RELEASE.AUTHORITY.UNAVAILABLE'; status: 503 };

export interface ReleaseAdmissionState {
  /** False when the registry/manifest store could not be read. */
  readonly authorityAvailable: boolean;
  /** Operations the ACTIVE verified manifest enables, or null when none is active. */
  readonly manifestEnabledOperations: ReadonlySet<string> | null;
  /** Operation ids present in the operation catalogue. */
  readonly catalogueOperations: ReadonlySet<string>;
  /** Operation ids whose profile row is ENABLED. */
  readonly profileEnabledOperations: ReadonlySet<string>;
}

const DISABLED = {
  admitted: false,
  code: 'RELEASE.OPERATION.DISABLED',
  status: 404,
} as const;

export function decideReleaseAdmission(
  operationId: string,
  state: ReleaseAdmissionState,
): ReleaseAdmissionDecision {
  if (!state.authorityAvailable) {
    return {
      admitted: false,
      code: 'RELEASE.AUTHORITY.UNAVAILABLE',
      status: 503,
    };
  }
  if (!state.manifestEnabledOperations) return DISABLED;
  if (!state.catalogueOperations.has(operationId)) return DISABLED;
  if (!state.manifestEnabledOperations.has(operationId)) return DISABLED;
  if (!state.profileEnabledOperations.has(operationId)) return DISABLED;
  return { admitted: true };
}
