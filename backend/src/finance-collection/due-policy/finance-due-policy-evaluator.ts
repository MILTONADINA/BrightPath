/**
 * FR-017 / BP-FINANCE-DUE-POLICY-001 (control prerequisite, never an
 * operation by itself): a pure evaluator of what an approved due policy
 * permits for one obligation at one instant. It never denies education or
 * safeguarding: penalties and every restriction (admission, progression,
 * transfer, graduation, documents, meals, health, safeguarding) are always
 * false, because no approved operation for them exists. Only an overdue label
 * and a reminder can ever be permitted, and only when the policy is present
 * and complete, the value is plainly unsettled, the school-local date is past
 * due plus grace, and (for a reminder) an appeal source says none is open.
 */

export const FINANCE_DUE_CONSEQUENCES = ['overdue_label', 'reminder'] as const;
export type FinanceDueConsequence = (typeof FINANCE_DUE_CONSEQUENCES)[number];

export type FinanceSettlementState =
  | 'unsettled'
  | 'partial'
  | 'disputed'
  | 'indeterminate'
  | 'settled';

export interface FinanceDuePolicyDecisions {
  grace_days: number | null;
  notice_days: number | null;
  fairness_rule_ref: string | null;
  partial_value_rule_ref: string | null;
  dispute_rule_ref: string | null;
  appeal_rule_ref: string | null;
  allowed_consequences: readonly string[];
}

export interface FinanceDueEvaluationInput {
  policy: FinanceDuePolicyDecisions | null;
  /** Calendar due date of the obligation, YYYY-MM-DD. */
  dueDate: string | null;
  /** The school's authoritative IANA timezone; null when unresolved. */
  timezone: string | null;
  now: Date;
  settlement: FinanceSettlementState;
  /** null when no appeal source can say; then no reminder is permitted. */
  appealOpen: boolean | null;
}

export type FinanceDueEvaluationReason =
  | 'due_policy_absent'
  | 'due_policy_incomplete'
  | 'timezone_unresolved'
  | 'due_date_unknown'
  | 'settled'
  | 'value_partial'
  | 'value_disputed'
  | 'value_indeterminate'
  | 'not_past_grace'
  | 'past_grace';

export interface FinanceDueEvaluation {
  overdue_label: boolean;
  reminder: boolean;
  penalty: false;
  restrictions: readonly [];
  school_local_date: string | null;
  reason: FinanceDueEvaluationReason;
  /** A case that is not plainly unsettled stays visible for authorized review. */
  needs_review: boolean;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function none(
  reason: FinanceDueEvaluationReason,
  localDate: string | null,
  needsReview = false,
): FinanceDueEvaluation {
  return {
    overdue_label: false,
    reminder: false,
    penalty: false,
    restrictions: [],
    school_local_date: localDate,
    reason,
    needs_review: needsReview,
  };
}

/** Every decision the policy must carry before any consequence is possible. */
export function missingDecisions(policy: FinanceDuePolicyDecisions): string[] {
  const missing: string[] = [];
  if (policy.grace_days === null) missing.push('grace');
  if (policy.notice_days === null) missing.push('notice');
  if (!policy.fairness_rule_ref?.trim()) missing.push('fairness');
  if (!policy.partial_value_rule_ref?.trim()) missing.push('partial_value');
  if (!policy.dispute_rule_ref?.trim()) missing.push('dispute');
  if (!policy.appeal_rule_ref?.trim()) missing.push('appeal');
  return missing;
}

/** The calendar date at `now` in `timezone`, or null for an invalid zone. */
export function schoolLocalDate(timezone: string, now: Date): string | null {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    return null;
  }
}

function addDays(isoDate: string, days: number): string {
  const at = new Date(`${isoDate}T00:00:00.000Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

export function evaluateDuePolicy(
  input: FinanceDueEvaluationInput,
): FinanceDueEvaluation {
  if (!input.policy) return none('due_policy_absent', null);
  if (missingDecisions(input.policy).length > 0) {
    return none('due_policy_incomplete', null);
  }
  const localDate = input.timezone
    ? schoolLocalDate(input.timezone, input.now)
    : null;
  if (!localDate) return none('timezone_unresolved', null);
  if (!input.dueDate || !DATE_ONLY.test(input.dueDate)) {
    return none('due_date_unknown', localDate);
  }
  switch (input.settlement) {
    case 'settled':
      return none('settled', localDate);
    case 'partial':
      return none('value_partial', localDate, true);
    case 'disputed':
      return none('value_disputed', localDate, true);
    case 'indeterminate':
      return none('value_indeterminate', localDate, true);
    default:
      break;
  }
  const graceEnds = addDays(input.dueDate, input.policy.grace_days ?? 0);
  if (localDate <= graceEnds) return none('not_past_grace', localDate);
  const allowed = new Set(input.policy.allowed_consequences);
  return {
    overdue_label: allowed.has('overdue_label'),
    reminder: allowed.has('reminder') && input.appealOpen === false,
    penalty: false,
    restrictions: [],
    school_local_date: localDate,
    reason: 'past_grace',
    needs_review: false,
  };
}
