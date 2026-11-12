/**
 * Clinical release gate (Feature 07, FR-009 / BP-RELEASE-AC-001).
 *
 * No clinical operation is in FIRST_SCHOOL_PORTAL_V1, so the portal must have
 * no reachable clinical route and no clinical navigation. The portal has no
 * signed release-profile client yet (ADR-007 is proposed, not accepted), and
 * the tenant feature-flag service (`@/lib/featureFlags`) is not a release
 * authority: it can be flipped by an env override or a tenant toggle, and the
 * spec says "Flags: profile membership only". So this gate is a closed,
 * deny-by-default constant. It is the single place a later accepted release
 * profile client plugs in; until then every answer is "disabled".
 *
 * The server still answers a typed denial for every clinical operation
 * (`ReleaseOperationDisabled` / `ReleaseAdmissionGuard`); this gate only keeps
 * the portal from offering a path that cannot succeed.
 */

/** Clinical operations a release profile may later admit (working labels). */
export type ClinicalReleaseOperation =
  | 'clinical-encounter-read'
  | 'clinical-encounter-record'
  | 'clinical-encounter-correction'
  | 'clinical-medication-order-read'
  | 'clinical-medication-order'
  | 'clinical-medication-administration'
  | 'clinical-emergency-action'
  | 'clinical-screening-observation'
  | 'clinical-referral'
  | 'clinical-billing';

export const CLINICAL_RELEASE_OPERATIONS: readonly ClinicalReleaseOperation[] = [
  'clinical-encounter-read',
  'clinical-encounter-record',
  'clinical-encounter-correction',
  'clinical-medication-order-read',
  'clinical-medication-order',
  'clinical-medication-administration',
  'clinical-emergency-action',
  'clinical-screening-observation',
  'clinical-referral',
  'clinical-billing',
];

/**
 * The operations the active release profile admits. Empty: no profile admits
 * any clinical operation today. Frozen so no runtime code can widen it.
 */
const ADMITTED_OPERATIONS: ReadonlySet<ClinicalReleaseOperation> = Object.freeze(
  new Set<ClinicalReleaseOperation>(),
);

/** True only when the active release profile admits this clinical operation. */
export function isClinicalOperationAdmitted(
  operation: ClinicalReleaseOperation,
): boolean {
  return ADMITTED_OPERATIONS.has(operation);
}

/**
 * True only when at least one clinical operation is admitted. Routes and any
 * future navigation entry are mounted only while this is true (FR-009).
 */
export function isClinicalSurfaceAdmitted(): boolean {
  return CLINICAL_RELEASE_OPERATIONS.some(isClinicalOperationAdmitted);
}
