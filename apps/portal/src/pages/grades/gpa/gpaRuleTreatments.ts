/**
 * FR-007 / FR-008 / US-90.4 (BP-BLUEPRINT-0582-001): the GPA rule checklist.
 * Every treatment element the backend requires is listed with the closed set of
 * values the server accepts; none is preselected. A missing element refuses the
 * rule with that element named, e.g. "GPA cannot be calculated: repeat
 * treatment is not defined". No "all semesters", failed-course or retake
 * treatment is ever assumed by the portal.
 */
import {
  GPA_RULE_ELEMENTS,
  GPA_RULE_VALUES,
  type GpaRuleElement,
  type GpaTreatments,
} from '@/lib/api/transcript-gpa-config';

export const ELEMENT_LABELS: Record<GpaRuleElement, string> = {
  publication_states: 'publication states included',
  periods: 'period scope',
  attempted_vs_earned: 'attempted versus earned credits',
  transfer: 'transfer and equivalency treatment',
  failed: 'failed course treatment',
  withdrawn: 'withdrawal treatment',
  incomplete: 'incomplete treatment',
  repeats: 'repeat treatment',
  amnesty: 'academic amnesty',
  programme_change: 'programme change treatment',
  rounding: 'rounding',
};

export const VALUE_LABELS: Record<string, string> = {
  published: 'Published results only',
  all_terms: 'All terms of the learner record',
  earned_credits: 'Earned credits',
  attempted_credits: 'Attempted credits',
  include: 'Include',
  exclude: 'Exclude',
  include_zero: 'Include with zero points',
  latest_attempt: 'Latest attempt replaces earlier attempts',
  all_attempts: 'Count every attempt',
  none: 'No amnesty',
  carry_forward: 'Carry results forward to the new programme',
  half_up_2dp: 'Half up to 2 decimal places',
};

export function valueLabel(value: string): string {
  return VALUE_LABELS[value] ?? value;
}

export function optionsFor(element: GpaRuleElement): readonly string[] {
  return GPA_RULE_VALUES[element];
}

/** Elements not yet given an accepted value, in the backend's declared order. */
export function missingElements(treatments: GpaTreatments): GpaRuleElement[] {
  return GPA_RULE_ELEMENTS.filter((element) => {
    const value = treatments[element];
    return !value || !GPA_RULE_VALUES[element].includes(value);
  });
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** "GPA cannot be calculated: repeat treatment is not defined". */
export function refusalMessage(missing: readonly GpaRuleElement[]): string | null {
  if (missing.length === 0) return null;
  const names = missing.map((element) => ELEMENT_LABELS[element]);
  return `GPA cannot be calculated: ${joinNames(names)} ${missing.length === 1 ? 'is' : 'are'} not defined`;
}

/**
 * Reads the element names out of a coded backend refusal message such as
 * "GPA.RULE.INCOMPLETE: missing repeats, rounding". Unknown names are dropped.
 */
export function elementsFromServerMessage(message: string): GpaRuleElement[] {
  const match = /GPA\.RULE\.(?:INCOMPLETE: missing|INVALID_VALUE:)\s*(.+)$/.exec(message);
  if (!match) return [];
  const known = new Set<string>(GPA_RULE_ELEMENTS);
  return match[1]
    .split(',')
    .map((part) => part.trim())
    .filter((part): part is GpaRuleElement => known.has(part));
}

/** Only the stated, accepted values; a rule is sent only when this is complete. */
export function completeTreatments(treatments: GpaTreatments): Record<GpaRuleElement, string> | null {
  if (missingElements(treatments).length > 0) return null;
  return Object.fromEntries(GPA_RULE_ELEMENTS.map((e) => [e, treatments[e] as string])) as Record<GpaRuleElement, string>;
}
