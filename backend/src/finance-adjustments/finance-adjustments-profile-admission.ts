/**
 * The one admission source the feature-18 catalogue and guard read: the
 * startup RELEASE_ADMISSION_SET (release-authority/staging-boot-policy.loader.ts),
 * resolved once from the locally signed staging profile manifest and immutable
 * afterwards. It is the same source the identity release gates consume, and it
 * is the only thing that can turn a catalogue row ENABLED here.
 *
 * This projection is ADR-007 section 2a / INV-AUTHZ-045 territory: a staging
 * manifest admits a requirement id and may carry signed cell overrides for the
 * ids it admits. A pending register cell still refuses admission without an
 * override. A release-restricted runtime is refused upstream by the loader, so
 * this file never evaluates a boot policy itself, and no environment variable,
 * role label or client flag is read here.
 */
import {
  GLOBAL_CRITERIA,
  immutableSet,
  type GlobalCriterion,
} from '../identity/identity-requirement-gate';
import type { ApplicabilityValue } from './applicability/finance-adjustments-applicability.register';

/** Criteria of the signed manifest are keyed `001`..`013`, not `BP_GLOBAL_AC_*`. */
const CRITERION_PREFIX = 'BP_GLOBAL_AC_';

/**
 * The startup admission set as this feature reads it. ReleaseAdmissionSet
 * (the RELEASE_ADMISSION_SET provider value) satisfies this shape; the signed
 * manifest keys cell overrides by `001`..`013`.
 */
export interface FinanceAdjustmentsReleaseAdmission {
  readonly admitted: ReadonlySet<string>;
  readonly cellOverrides: Readonly<
    Record<string, Readonly<Record<string, ApplicabilityValue>>>
  >;
}

export interface FinanceAdjustmentsProfileAdmission {
  /** Requirement ids the signed profile admits (identity rows and this feature). */
  readonly admitted: ReadonlySet<string>;
  /** Signed cell overrides, keyed by requirement id then `BP_GLOBAL_AC_00N`. */
  readonly cellOverrides: Readonly<
    Record<string, Readonly<Record<string, ApplicabilityValue>>>
  >;
}

/** No signed profile: every row keeps its register cells and stays DISABLED. */
export const NO_FINANCE_ADJUSTMENTS_PROFILE_ADMISSION: FinanceAdjustmentsProfileAdmission =
  Object.freeze({
    admitted: immutableSet<string>(),
    cellOverrides: Object.freeze({}),
  });

function criterionName(criterion: GlobalCriterion): string {
  return `${CRITERION_PREFIX}${criterion}`;
}

/**
 * Projects the startup admission set into this feature's vocabulary. Only an
 * admitted row keeps its overrides: a cell override for an unadmitted row is
 * dropped, never applied.
 */
export function financeAdjustmentsProfileAdmission(
  release: FinanceAdjustmentsReleaseAdmission,
): FinanceAdjustmentsProfileAdmission {
  const overrides: Record<
    string,
    Readonly<Record<string, ApplicabilityValue>>
  > = {};
  for (const requirementId of release.admitted) {
    const signed = release.cellOverrides[requirementId];
    if (!signed) continue;
    const cells: Record<string, ApplicabilityValue> = {};
    for (const criterion of GLOBAL_CRITERIA) {
      const value = signed[criterion];
      if (value !== undefined) cells[criterionName(criterion)] = value;
    }
    overrides[requirementId] = Object.freeze(cells);
  }
  return Object.freeze({
    admitted: release.admitted,
    cellOverrides: Object.freeze(overrides),
  });
}

/** True only when the signed profile names this requirement row. */
export function isFinanceAdjustmentsRowAdmitted(
  requirementId: string,
  admission: FinanceAdjustmentsProfileAdmission,
): boolean {
  return admission.admitted.has(requirementId);
}
