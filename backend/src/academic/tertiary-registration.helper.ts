/*
 * BPB-TERTIARY-REGISTRATION pure policy helpers (features/feature-88-tertiary-registration.md).
 * No I/O: every function is a deterministic evaluation over the inputs it is given.
 * Persistence, tenant/school scoping and HTTP surfaces are composed around these helpers.
 */

// ---------------------------------------------------------------------------
// FR-001 / US-88.1: registration coverage classification (control only).
// ---------------------------------------------------------------------------

export const REGISTRATION_COVERAGE_FAMILIES = [
  'registration',
  'timetable',
  'attendance',
  'progression',
  'examination',
] as const;

export type RegistrationCoverageFamily =
  (typeof REGISTRATION_COVERAGE_FAMILIES)[number];

export interface RegistrationCoverageProposal {
  /** Families whose own approval has been granted, one by one. */
  approved: RegistrationCoverageFamily[];
  /** Independent mapping present on the proposal for each family. */
  mappings: Partial<Record<RegistrationCoverageFamily, boolean>>;
  /** Coverage the proposal asks to claim for each family. */
  claims: RegistrationCoverageFamily[];
}

export type RegistrationCoverageOutcome =
  'covered' | 'refused_mapping_missing' | 'not_claimed';

export interface RegistrationCoverageResult {
  registrationApproved: boolean;
  /** Families that are activated: explicit approval only, never implied. */
  activatedFamilies: RegistrationCoverageFamily[];
  coverage: Record<RegistrationCoverageFamily, RegistrationCoverageOutcome>;
  /** This classification control emits no registration/timetable/attendance/progression/examination effect. */
  effects: readonly [];
}

export function classifyRegistrationCoverage(
  proposal: RegistrationCoverageProposal,
): RegistrationCoverageResult {
  const approved = new Set(proposal.approved);
  const claimed = new Set(proposal.claims);
  const coverage = {} as Record<
    RegistrationCoverageFamily,
    RegistrationCoverageOutcome
  >;
  for (const family of REGISTRATION_COVERAGE_FAMILIES) {
    if (!claimed.has(family)) {
      coverage[family] = 'not_claimed';
    } else if (proposal.mappings[family] === true) {
      coverage[family] = 'covered';
    } else {
      coverage[family] = 'refused_mapping_missing';
    }
  }
  return {
    registrationApproved: approved.has('registration'),
    activatedFamilies: REGISTRATION_COVERAGE_FAMILIES.filter((f) =>
      approved.has(f),
    ),
    coverage,
    effects: [],
  };
}
