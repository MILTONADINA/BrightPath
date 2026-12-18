/**
 * The one admission source the feature-18 catalogue and guard read: the
 * startup RELEASE_ADMISSION_SET (release-authority/staging-boot-policy.loader.ts),
 * resolved once from the locally signed staging profile manifest and immutable
 * afterwards — specifically its `finance` subset, the CLOSED list-A allow-list
 * derivation in `release-authority/finance-release-allowlist.ts`.
 *
 * Using the `finance` subset (not the identity admission set) is what makes a
 * feature-18 route reachable from a staging manifest at all: identity rows and
 * finance rows are disjoint, and the loader admits a finance row only when it
 * is both in list A and backed by a feature-18 or feature-19 register.
 *
 * This projection is ADR-007 section 2a / INV-AUTHZ-045 territory: a staging
 * manifest admits a requirement id and may carry signed cell overrides for the
 * ids it admits. A pending register cell still refuses admission without an
 * override. A release-restricted runtime is refused upstream by the loader, so
 * this file never evaluates a boot policy itself, and no environment variable,
 * role label or client flag is read here.
 */
import type { FinanceCollectionReleaseAdmission } from '../finance-collection/applicability/finance-collection-release-admission.helper';
import {
  GLOBAL_ACCEPTANCE_CRITERIA,
  type ApplicabilityValue,
} from './applicability/finance-adjustments-applicability.register';
import { immutableSet } from '../identity/identity-requirement-gate';
import { stagingListEntries } from '../release-authority/runtime-operation-admission.helper';

/**
 * The startup finance admission exactly as the staging loader resolves it:
 * admitted ids plus signed cell rows keyed `BP_GLOBAL_AC_00N`.
 * `ReleaseAdmissionSet.finance` is this shape.
 */
export type FinanceAdjustmentsReleaseAdmission =
  FinanceCollectionReleaseAdmission;

export interface FinanceAdjustmentsProfileAdmission {
  /** Requirement ids the signed profile admits for this feature. */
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

/**
 * Projects the startup finance admission into this feature's vocabulary. Only
 * an admitted row keeps its overrides: a cell override for an unadmitted row is
 * dropped, never applied, and only the 13 registered criteria are kept.
 */
export function financeAdjustmentsProfileAdmission(
  release: FinanceAdjustmentsReleaseAdmission,
): FinanceAdjustmentsProfileAdmission {
  const overrides: Record<
    string,
    Readonly<Record<string, ApplicabilityValue>>
  > = {};
  const named = stagingListEntries(release);
  for (const requirementId of named) {
    const signed = release.cellOverrides[requirementId];
    if (!signed) continue;
    const cells: Record<string, ApplicabilityValue> = {};
    for (const criterion of GLOBAL_ACCEPTANCE_CRITERIA) {
      const value = signed[criterion];
      if (value !== undefined) cells[criterion] = value;
    }
    overrides[requirementId] = Object.freeze(cells);
  }
  return Object.freeze({
    admitted: immutableSet(named),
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
