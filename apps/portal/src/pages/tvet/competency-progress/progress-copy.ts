/**
 * Feature 91 progress copy (FR-011, US-91.6, Screen Requirements item 3).
 * Every state has a text label; none of unassessed, missing, pending,
 * conflicted or invalidated is ever labelled or counted as a failure.
 */
import type {
  CompetencyProgressCountKey,
  CompetencyProgressUnit,
} from '@/hooks/useTvet/competencyProgress';

export const COUNT_LABELS: Record<CompetencyProgressCountKey, string> = {
  competent: 'Competent',
  notYetCompetent: 'Not yet competent',
  unassessed: 'Not yet assessed',
  pending: 'Pending',
  missing: 'Missing evidence',
  conflicted: 'Conflicted',
  invalidated: 'Invalidated',
};

/** Display order: assessed results first, then the states that are not results. */
export const COUNT_ORDER: CompetencyProgressCountKey[] = [
  'competent',
  'notYetCompetent',
  'unassessed',
  'pending',
  'missing',
  'conflicted',
  'invalidated',
];

/** Theme palette paths; colour is never the only carrier (text labels and a table). */
export const COUNT_COLOURS: Record<CompetencyProgressCountKey, string> = {
  competent: 'success.main',
  notYetCompetent: 'warning.dark',
  unassessed: 'grey.400',
  pending: 'info.main',
  missing: 'grey.600',
  conflicted: 'secondary.main',
  invalidated: 'grey.800',
};

const STATE_TO_KEY: Record<string, CompetencyProgressCountKey> = {
  unassessed: 'unassessed',
  missing: 'missing',
  pending: 'pending',
  conflicted: 'conflicted',
  invalidated: 'invalidated',
};

/**
 * Bucket of one unit row, or null when the backend sent a state this client
 * does not know (shown as the raw value, never guessed).
 */
export function unitCountKey(unit: CompetencyProgressUnit): CompetencyProgressCountKey | null {
  if (unit.state === 'assessed') return unit.competent ? 'competent' : 'notYetCompetent';
  return STATE_TO_KEY[unit.state] ?? null;
}

export function unitStateLabel(unit: CompetencyProgressUnit): string {
  const key = unitCountKey(unit);
  return key ? COUNT_LABELS[key] : unit.state;
}

export const EMPTY_PROGRAMME_COPY = 'No competencies defined for this programme';

export const PROGRESS_OFFLINE_COPY =
  'You are offline. Competency progress is shown online only, so no saved copy is displayed.';

export const PROGRESS_NOT_FAILURE_COPY =
  'Not yet assessed, pending, missing evidence, conflicted and invalidated units are counted separately and never as failures.';

export function denominatorHeadline(denominator: number, ruleVersionIds: string[]): string {
  const noun = denominator === 1 ? 'competency' : 'competencies';
  if (ruleVersionIds.length === 0) return `${denominator} ${noun}`;
  const rules = ruleVersionIds.length === 1 ? 'rule' : 'rules';
  return `${denominator} ${noun} - ${rules} ${ruleVersionIds.join(', ')}`;
}
