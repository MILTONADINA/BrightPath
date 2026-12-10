/**
 * FR-008 / US-90.4 (BP-BLUEPRINT-0582-001): a GPA calculation runs only under a
 * named rule version that states every treatment element. A missing element
 * is never defaulted: no "all semesters", failed-course or retake treatment is
 * assumed. The calculation is refused as incomplete and the missing element(s)
 * are named.
 *
 * The element list follows FR-007. Values are institution data; this module
 * supplies no default for any of them.
 */

export const GPA_RULE_REQUIRED_ELEMENTS = [
  'publication_states',
  'periods',
  'attempted_vs_earned',
  'transfer',
  'failed',
  'withdrawn',
  'incomplete',
  'repeats',
  'amnesty',
  'programme_change',
  'rounding',
] as const;

export type GpaRuleElement = (typeof GPA_RULE_REQUIRED_ELEMENTS)[number];

/** A rule version as stored; each element is null/undefined until the institution states it. */
export interface GpaRuleVersion {
  version_no: number;
  treatments: Partial<Record<GpaRuleElement, unknown>>;
}

/**
 * Closed vocabulary per element (FR-007). Only the values the stored grade data
 * can express are accepted; a value outside the list is refused at activation
 * and on read, never approximated. Elements the data carries no marker for
 * (transfer, incomplete, amnesty, programme change) accept only the value that
 * matches the data as stored; see docs/history/PR-NOTES.md.
 */
export const GPA_RULE_VALUES: Record<GpaRuleElement, readonly string[]> = {
  publication_states: ['published'],
  periods: ['all_terms'],
  attempted_vs_earned: ['earned_credits', 'attempted_credits'],
  transfer: ['include', 'exclude'],
  failed: ['include_zero'],
  withdrawn: ['include', 'exclude'],
  incomplete: ['exclude'],
  repeats: ['latest_attempt', 'all_attempts'],
  amnesty: ['none'],
  programme_change: ['carry_forward'],
  rounding: ['half_up_2dp'],
};

export type GpaRuleErrorCode =
  'GPA.RULE.MISSING' | 'GPA.RULE.INCOMPLETE' | 'GPA.RULE.INVALID_VALUE';

export class GpaRuleError extends Error {
  constructor(
    readonly code: GpaRuleErrorCode,
    readonly missing: readonly GpaRuleElement[],
  ) {
    super(
      code === 'GPA.RULE.MISSING'
        ? 'GPA.RULE.MISSING: no GPA rule version is in force'
        : code === 'GPA.RULE.INCOMPLETE'
          ? `GPA.RULE.INCOMPLETE: missing ${missing.join(', ')}`
          : `GPA.RULE.INVALID_VALUE: ${missing.join(', ')}`,
    );
  }
}

const isStated = (value: unknown): boolean =>
  value !== undefined &&
  value !== null &&
  !(typeof value === 'string' && value.trim() === '');

/**
 * Refuse a missing rule, a rule that does not state every element, or a stated
 * value outside the closed vocabulary. Returns the rule unchanged when complete;
 * never fills a missing element in.
 */
export function assertGpaRuleComplete(
  rule: GpaRuleVersion | null | undefined,
): GpaRuleVersion {
  if (!rule) throw new GpaRuleError('GPA.RULE.MISSING', []);
  const missing = GPA_RULE_REQUIRED_ELEMENTS.filter(
    (element) => !isStated(rule.treatments[element]),
  );
  if (missing.length > 0)
    throw new GpaRuleError('GPA.RULE.INCOMPLETE', missing);
  const invalid = GPA_RULE_REQUIRED_ELEMENTS.filter(
    (element) =>
      !GPA_RULE_VALUES[element].includes(rule.treatments[element] as string),
  );
  if (invalid.length > 0)
    throw new GpaRuleError('GPA.RULE.INVALID_VALUE', invalid);
  return rule;
}
