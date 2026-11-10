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

export type GpaRuleErrorCode = 'GPA.RULE.MISSING' | 'GPA.RULE.INCOMPLETE';

export class GpaRuleError extends Error {
  constructor(
    readonly code: GpaRuleErrorCode,
    readonly missing: readonly GpaRuleElement[],
  ) {
    super(
      code === 'GPA.RULE.MISSING'
        ? 'GPA.RULE.MISSING: no GPA rule version is in force'
        : `GPA.RULE.INCOMPLETE: missing ${missing.join(', ')}`,
    );
  }
}

const isStated = (value: unknown): boolean =>
  value !== undefined &&
  value !== null &&
  !(typeof value === 'string' && value.trim() === '');

/**
 * Refuse a missing rule or any rule that does not state every element. Returns
 * the rule unchanged when complete; never fills a missing element in.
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
  return rule;
}
