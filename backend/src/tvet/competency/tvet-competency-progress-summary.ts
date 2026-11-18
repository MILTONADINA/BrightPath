import type { TvetCompetencyDerivation } from './tvet-competency-derivation';
import {
  TVET_COMPETENCY_COUNT_KEYS,
  type TvetCompetencyCountKey,
} from './tvet-competency-states';

export const TVET_PROGRESS_FORMULA =
  'percentage = floor(1000 * competent / denominator) / 10; denominator = every unit version the programme references; unassessed, missing, pending, conflicted and invalidated are counted separately and never as failures; null when denominator is 0';

export interface TvetUnitProjectionRow {
  unitKey: string;
  unitVersionId: string;
  derivation: TvetCompetencyDerivation;
}

export interface TvetProgressSummary {
  denominator: number;
  ruleVersionIds: string[];
  counts: Record<TvetCompetencyCountKey, number>;
  percentage: number | null;
  formula: string;
  emptyReason: 'no_competencies_defined' | null;
}

function bucket(d: TvetCompetencyDerivation): TvetCompetencyCountKey {
  if (d.state === 'assessed') {
    return d.resultClass === 'competent' ? 'competent' : 'notYetCompetent';
  }
  return d.state;
}

/**
 * FR-011 / SC-003: the counts partition the denominator exactly; the
 * percentage follows the stated formula and is absent for an empty programme.
 */
export function summarizeTvetProgress(
  rows: TvetUnitProjectionRow[],
): TvetProgressSummary {
  const counts = Object.fromEntries(
    TVET_COMPETENCY_COUNT_KEYS.map((k) => [k, 0]),
  ) as Record<TvetCompetencyCountKey, number>;
  for (const row of rows) counts[bucket(row.derivation)] += 1;
  const denominator = rows.length;
  return {
    denominator,
    ruleVersionIds: [
      ...new Set(rows.map((r) => r.derivation.ruleVersionId)),
    ].sort(),
    counts,
    percentage:
      denominator === 0
        ? null
        : Math.floor((1000 * counts.competent) / denominator) / 10,
    formula: TVET_PROGRESS_FORMULA,
    emptyReason: denominator === 0 ? 'no_competencies_defined' : null,
  };
}
