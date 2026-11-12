/**
 * FR-023 / US-90.12 (BP-BLUEPRINT-0590-001): academic standing is a reasoned,
 * versioned, appealable decision by an authorized actor. The standing code is
 * supplied by that actor and is never computed from a cached GPA.
 */
import {
  minimumStandingProjection,
  type StandingProjection,
} from './support-grant.helper';

export const STANDING_CODES = [
  'good_standing',
  'reduced_load',
  'probation',
  'support_action',
  'discontinuation',
] as const;

export type StandingCode = (typeof STANDING_CODES)[number];

/** Returned for a learner who has no standing decision yet (never a GPA-derived code). */
export const NO_DECISION = 'no_decision' as const;

export interface StandingDecisionRow {
  id: string;
  student_id: string;
  standing_code: string;
  decided_at: Date;
}

/** Minimum standing projection of the latest decision: decision reference fields only. */
export function standingDecisionProjection(
  row: StandingDecisionRow,
): StandingProjection {
  return minimumStandingProjection({
    student_id: row.student_id,
    academic_standing: row.standing_code,
    decision_id: row.id,
    effective_at: row.decided_at.toISOString(),
  });
}
