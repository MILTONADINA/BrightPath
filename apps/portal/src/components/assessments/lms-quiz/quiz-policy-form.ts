/**
 * Policy form model for feature 71 (FR-002). Field groups follow the spec's
 * policy partitions; every field except the proctoring review reference is
 * required by the backend DTO. Exact decimals stay strings.
 */
import type { LmsQuizPolicyInput } from '@/lib/api/lms/lms-quiz.fetch';
import { fractionDigits, isQuizDecimal } from './quiz-decimal';

export const EXPLANATION_POLICIES = ['NEVER', 'AFTER_WINDOW_CLOSE', 'AFTER_RESULT_RELEASE'] as const;

export type PolicyForm = Record<keyof LmsQuizPolicyInput, string>;

export interface PolicyField {
  name: keyof LmsQuizPolicyInput;
  label: string;
  required: boolean;
  kind: 'text' | 'decimal' | 'int' | 'datetime' | 'bool' | 'explanation';
}

export interface PolicyGroup {
  title: string;
  fields: PolicyField[];
}

const t = (name: keyof LmsQuizPolicyInput, label: string, kind: PolicyField['kind'] = 'text', required = true): PolicyField => ({
  name,
  label,
  kind,
  required,
});

export const POLICY_GROUPS: PolicyGroup[] = [
  {
    title: 'Score',
    fields: [
      t('max_score', 'Maximum score (exact decimal)', 'decimal'),
      t('score_unit', 'Score unit'),
      t('score_precision', 'Score precision (0-4 decimal places)', 'int'),
      t('scoring_policy_ref', 'Scoring policy reference'),
    ],
  },
  { title: 'Publication', fields: [t('publication_policy_ref', 'Publication policy reference'), t('explanation_policy', 'Explanation disclosure', 'explanation')] },
  {
    title: 'Timing and accommodation',
    fields: [
      t('timing_policy_ref', 'Timing policy reference'),
      t('accommodation_policy_ref', 'Accommodation policy reference'),
      t('duration_seconds', 'Duration (seconds, 1-86400)', 'int'),
      t('opens_at', 'Opens at (instant with offset)', 'datetime'),
      t('opens_inclusive', 'Opening instant is inside the window', 'bool'),
      t('closes_at', 'Closes at (instant with offset)', 'datetime'),
      t('closes_inclusive', 'Closing instant is inside the window', 'bool'),
      t('local_timezone', 'Time zone (e.g. Africa/Nairobi)'),
      t('calendar_version', 'Calendar version'),
    ],
  },
  { title: 'Attempts', fields: [t('attempt_policy_ref', 'Attempt policy reference'), t('attempts_allowed', 'Attempts allowed (1-100)', 'int')] },
  { title: 'Delivery', fields: [t('delivery_policy_ref', 'Delivery policy reference')] },
  {
    title: 'Integrity',
    fields: [
      t('integrity_policy_ref', 'Integrity policy reference'),
      t('proctoring_review_ref', 'Proctoring review reference (separately reviewed)', 'text', false),
    ],
  },
];

export const EMPTY_POLICY_FORM: PolicyForm = {
  max_score: '',
  score_unit: '',
  score_precision: '',
  scoring_policy_ref: '',
  publication_policy_ref: '',
  timing_policy_ref: '',
  accommodation_policy_ref: '',
  attempt_policy_ref: '',
  delivery_policy_ref: '',
  integrity_policy_ref: '',
  proctoring_review_ref: '',
  attempts_allowed: '',
  explanation_policy: '',
  duration_seconds: '',
  opens_at: '',
  closes_at: '',
  opens_inclusive: 'true',
  closes_inclusive: 'false',
  local_timezone: '',
  calendar_version: '',
};

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

function intIn(value: string, min: number, max: number): boolean {
  return /^\d{1,6}$/.test(value) && Number.parseInt(value, 10) >= min && Number.parseInt(value, 10) <= max;
}

/** Field name to message; empty when the form can be sent. */
export function policyFormErrors(form: PolicyForm): Partial<Record<keyof LmsQuizPolicyInput, string>> {
  const errors: Partial<Record<keyof LmsQuizPolicyInput, string>> = {};
  for (const group of POLICY_GROUPS) {
    for (const f of group.fields) {
      if (f.required && form[f.name].trim() === '') errors[f.name] = 'Required';
    }
  }
  if (form.max_score && !isQuizDecimal(form.max_score)) errors.max_score = 'Exact decimal, at most 4 decimal places';
  if (form.score_precision && !intIn(form.score_precision, 0, 4)) errors.score_precision = 'Whole number 0-4';
  if (form.max_score && intIn(form.score_precision, 0, 4) && fractionDigits(form.max_score) > Number.parseInt(form.score_precision, 10)) {
    errors.max_score = 'More decimal places than the score precision';
  }
  if (form.attempts_allowed && !intIn(form.attempts_allowed, 1, 100)) errors.attempts_allowed = 'Whole number 1-100';
  if (form.duration_seconds && !intIn(form.duration_seconds, 1, 86400)) errors.duration_seconds = 'Whole number 1-86400';
  for (const name of ['opens_at', 'closes_at'] as const) {
    if (form[name] && !INSTANT.test(form[name].trim())) errors[name] = 'Use e.g. 2026-11-12T08:00:00+03:00';
  }
  return errors;
}

/**
 * The backend requires a canonical instant with an explicit offset; the author
 * types it (e.g. 2026-11-12T08:00:00+03:00). It is never inferred from the
 * browser's own time zone.
 */
export function toPolicyInput(form: PolicyForm): LmsQuizPolicyInput {
  return {
    max_score: form.max_score.trim(),
    score_unit: form.score_unit.trim(),
    score_precision: Number.parseInt(form.score_precision, 10),
    scoring_policy_ref: form.scoring_policy_ref.trim(),
    publication_policy_ref: form.publication_policy_ref.trim(),
    timing_policy_ref: form.timing_policy_ref.trim(),
    accommodation_policy_ref: form.accommodation_policy_ref.trim(),
    attempt_policy_ref: form.attempt_policy_ref.trim(),
    delivery_policy_ref: form.delivery_policy_ref.trim(),
    integrity_policy_ref: form.integrity_policy_ref.trim(),
    ...(form.proctoring_review_ref.trim() ? { proctoring_review_ref: form.proctoring_review_ref.trim() } : {}),
    attempts_allowed: Number.parseInt(form.attempts_allowed, 10),
    explanation_policy: form.explanation_policy,
    duration_seconds: Number.parseInt(form.duration_seconds, 10),
    opens_at: form.opens_at.trim(),
    closes_at: form.closes_at.trim(),
    opens_inclusive: form.opens_inclusive === 'true',
    closes_inclusive: form.closes_inclusive === 'true',
    local_timezone: form.local_timezone.trim(),
    calendar_version: form.calendar_version.trim(),
  };
}
