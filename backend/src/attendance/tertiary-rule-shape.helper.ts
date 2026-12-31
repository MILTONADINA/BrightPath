import type { Prisma } from '@prisma/client';
import { tertiaryStateConflict } from './tertiary-attendance-decisions.helper';
import {
  parseEligibilityRule,
  parseEngagementModel,
  parseExceptionPolicy,
  parseExcuseRule,
  parseNoticePolicy,
  type ApprovedRuleRow,
  type TertiaryRuleKind,
} from './tertiary-policy-rules.helper';

/**
 * LB-08-SUPPRESSION (features/feature-31): staff-internal learner aggregates are
 * suppressed below five; school policy may raise the floor, never lower it.
 */
export const ENGAGEMENT_COHORT_FLOOR = 5;

const PARSERS: Record<
  TertiaryRuleKind,
  (row: ApprovedRuleRow) => object | null
> = {
  ELIGIBILITY: parseEligibilityRule,
  NOTICE: parseNoticePolicy,
  EXCUSE: parseExcuseRule,
  EXCEPTION: parseExceptionPolicy,
  ENGAGEMENT_MODEL: parseEngagementModel,
};

/** The institution's own interpretation text of an engagement model, if any. */
export function modelInterpretation(rule: Prisma.JsonValue): string | null {
  if (!rule || typeof rule !== 'object' || Array.isArray(rule)) return null;
  const text = rule.interpretation;
  return typeof text === 'string' && text.trim() ? text : null;
}

/**
 * A rule is accepted only when the reader of its kind can read it; the platform
 * repairs nothing and supplies no value.
 */
export function assertRuleReadable(
  kind: TertiaryRuleKind,
  rule: Prisma.JsonValue,
): void {
  const row = { id: 'draft', version_no: 1, rule };
  if (!PARSERS[kind](row))
    throw tertiaryStateConflict(`The rule is not a readable ${kind} rule`);
  if (kind !== 'ENGAGEMENT_MODEL') return;
  const model = parseEngagementModel(row);
  if (!model || model.minimumCohort < ENGAGEMENT_COHORT_FLOOR)
    throw tertiaryStateConflict(
      `An engagement model cannot set a minimum cohort below ${ENGAGEMENT_COHORT_FLOOR}`,
    );
  if (!modelInterpretation(rule))
    throw tertiaryStateConflict(
      'An engagement model carries its own interpretation text',
    );
}
