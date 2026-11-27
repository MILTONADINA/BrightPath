import { LIFECYCLE_DECISIONS } from '../common/graph-domain-persistence-policy-helper';

/**
 * BP-PROGRESSION-WITHDRAW-001 / BP-BLUEPRINT-0548-R04 (feature 14 FR-010):
 * a progression lifecycle mapping that omits the independent standing,
 * probation or deferral decision is reported as a DISTINCT missing
 * requirement, never as complete coverage. Probation is never derived from
 * promotion, repetition, withdrawal, graduation or re-entry: an entry that is
 * derived from another decision does not count as coverage and is reported.
 *
 * Pure: no I/O, no clock. The standing/probation/deferral decisions themselves
 * are out of scope for feature 14; this only reports their absence.
 */
export type LifecycleDecision = (typeof LIFECYCLE_DECISIONS)[number];

/** The independent decisions BLUEPRINT 20.2 adds (BP-CAND-0548). */
export const INDEPENDENT_STANDING_DECISIONS = [
  'standing',
  'probation',
  'deferral',
] as const satisfies readonly LifecycleDecision[];

export interface LifecycleMappingEntry {
  decision: string;
  /**
   * The decision this entry is derived from, if any. An independent decision
   * carries none; "probation derived from repetition" carries 'repetition'.
   */
  derived_from?: string | null;
}

export type MissingRequirementCode =
  | 'MISSING_PROMOTION_DECISION'
  | 'MISSING_REPETITION_DECISION'
  | 'MISSING_GRADUATION_DECISION'
  | 'MISSING_WITHDRAWAL_DECISION'
  | 'MISSING_RE_ENTRY_DECISION'
  | 'MISSING_STANDING_DECISION'
  | 'MISSING_PROBATION_DECISION'
  | 'MISSING_DEFERRAL_DECISION';

export interface MissingLifecycleRequirement {
  decision: LifecycleDecision;
  code: MissingRequirementCode;
  /** True for standing, probation and deferral (independent decisions). */
  independent: boolean;
}

export interface RejectedLifecycleEntry {
  decision: string;
  reason:
    'DERIVED_FROM_OTHER_DECISION' | 'UNKNOWN_DECISION' | 'DUPLICATE_DECISION';
  derived_from: string | null;
}

export interface LifecycleCoverageReport {
  /** True only when every decision is independently mapped and nothing was rejected. */
  complete: boolean;
  covered: LifecycleDecision[];
  missing: MissingLifecycleRequirement[];
  rejected: RejectedLifecycleEntry[];
}

function isDecision(value: string): value is LifecycleDecision {
  return (LIFECYCLE_DECISIONS as readonly string[]).includes(value);
}

function missingCode(decision: LifecycleDecision): MissingRequirementCode {
  return `MISSING_${decision.replace('-', '_').toUpperCase()}_DECISION` as MissingRequirementCode;
}

function isIndependent(decision: LifecycleDecision): boolean {
  return (INDEPENDENT_STANDING_DECISIONS as readonly string[]).includes(
    decision,
  );
}

export function reportProgressionLifecycleCoverage(
  mapping: readonly LifecycleMappingEntry[],
): LifecycleCoverageReport {
  const covered = new Set<LifecycleDecision>();
  const rejected: RejectedLifecycleEntry[] = [];
  for (const entry of mapping) {
    const derivedFrom = entry.derived_from ?? null;
    if (!isDecision(entry.decision)) {
      rejected.push({
        decision: entry.decision,
        reason: 'UNKNOWN_DECISION',
        derived_from: derivedFrom,
      });
      continue;
    }
    if (derivedFrom !== null) {
      // 0548-R04: no decision is implicitly created by another one.
      rejected.push({
        decision: entry.decision,
        reason: 'DERIVED_FROM_OTHER_DECISION',
        derived_from: derivedFrom,
      });
      continue;
    }
    if (covered.has(entry.decision)) {
      rejected.push({
        decision: entry.decision,
        reason: 'DUPLICATE_DECISION',
        derived_from: null,
      });
      continue;
    }
    covered.add(entry.decision);
  }
  const missing = LIFECYCLE_DECISIONS.filter((d) => !covered.has(d)).map(
    (decision) => ({
      decision,
      code: missingCode(decision),
      independent: isIndependent(decision),
    }),
  );
  const derivedRejections = rejected.some(
    (r) => r.reason === 'DERIVED_FROM_OTHER_DECISION',
  );
  return {
    complete: missing.length === 0 && !derivedRejections,
    covered: LIFECYCLE_DECISIONS.filter((d) => covered.has(d)),
    missing,
    rejected,
  };
}

/** True only when probation is mapped as its own, independent decision. */
export function claimsProbationCoverage(
  mapping: readonly LifecycleMappingEntry[],
): boolean {
  return reportProgressionLifecycleCoverage(mapping).covered.includes(
    'probation',
  );
}
