import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/** Explicit duration units; there is no implied unit. */
export const TVET_DURATION_UNITS = [
  'hours',
  'minutes',
  'days',
  'weeks',
] as const;
export type TvetDurationUnit = (typeof TVET_DURATION_UNITS)[number];

/**
 * FR-003: one declared requirement for a component. Every value names its
 * unit and the source rule version that requires it.
 */
export interface TvetDurationRequirement {
  componentKey: string;
  required: number;
  unit: TvetDurationUnit;
  sourceRuleVersionId: string;
}

export interface TvetObservedDuration {
  componentKey: string;
  observed: number;
  unit: TvetDurationUnit;
}

export interface TvetDurationProgress {
  componentKey: string;
  /** null when no duration rule exists: never a 40/80 (or any) fallback. */
  required: number | null;
  observed: number | null;
  unit: TvetDurationUnit | null;
  sourceRuleVersionId: string | null;
}

/** Refuses malformed declarations; an absent list is valid (no rule). */
export function assertTvetDurationRequirements(
  requirements: TvetDurationRequirement[] | null,
  componentKeys: string[],
  ruleVersionId: string,
): void {
  if (requirements === null) return;
  const seen = new Set<string>();
  for (const r of requirements) {
    const bad =
      !componentKeys.includes(r.componentKey) ||
      seen.has(r.componentKey) ||
      !TVET_DURATION_UNITS.includes(r.unit) ||
      !Number.isFinite(r.required) ||
      r.required < 0 ||
      r.sourceRuleVersionId !== ruleVersionId;
    if (bad) {
      throw new DomainException(
        ErrorCode.COMPETENCY_RULE_INVALID,
        `Duration requirement for ${r.componentKey} is invalid`,
      );
    }
    seen.add(r.componentKey);
  }
}

/**
 * Progress view of declared vs observed duration. A component without a
 * declared requirement yields `required: null`; observed time in a different
 * unit is not converted (null) rather than guessed.
 */
export function tvetDurationProgress(
  componentKeys: string[],
  requirements: TvetDurationRequirement[] | null,
  observed: TvetObservedDuration[],
): TvetDurationProgress[] {
  return componentKeys.map((key) => {
    const req = requirements?.find((r) => r.componentKey === key) ?? null;
    const obs = observed.filter((o) => o.componentKey === key);
    if (!req) {
      return {
        componentKey: key,
        required: null,
        observed: null,
        unit: null,
        sourceRuleVersionId: null,
      };
    }
    const sameUnit = obs.every((o) => o.unit === req.unit);
    return {
      componentKey: key,
      required: req.required,
      observed:
        obs.length === 0 || !sameUnit
          ? null
          : obs.reduce((sum, o) => sum + o.observed, 0),
      unit: req.unit,
      sourceRuleVersionId: req.sourceRuleVersionId,
    };
  });
}

/**
 * FR-004: duration and attendance are informational only. This function is
 * the single place progress asks "is this learner competent?" and it ignores
 * every duration/attendance input by construction: only the derivation state
 * and class decide.
 */
export function tvetCompetenceEstablished(input: {
  derivationState: string;
  derivationClass: 'competent' | 'notYetCompetent' | null;
  durations?: TvetDurationProgress[];
  attendanceRate?: number | null;
}): boolean {
  return (
    input.derivationState === 'assessed' &&
    input.derivationClass === 'competent'
  );
}
