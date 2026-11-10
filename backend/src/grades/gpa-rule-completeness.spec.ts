import {
  assertGpaRuleComplete,
  GPA_RULE_REQUIRED_ELEMENTS,
  GpaRuleError,
  type GpaRuleVersion,
} from './gpa-rule-completeness.helper';

/**
 * FR-008 (BP-BLUEPRINT-0582-001): an incomplete GPA rule refuses the
 * calculation and names each missing element; nothing is defaulted.
 */
describe('FR-008 incomplete GPA rule refusal', () => {
  const completeTreatments = {
    publication_states: ['published'],
    periods: ['2026-S1', '2026-S2'],
    attempted_vs_earned: 'earned',
    transfer: 'exclude',
    failed: 'include_zero',
    withdrawn: 'exclude',
    incomplete: 'exclude',
    repeats: 'replace',
    amnesty: 'none',
    programme_change: 'carry_forward',
    rounding: { places: 2, mode: 'half_up' },
  };

  const rule = (
    overrides: Partial<Record<string, unknown>> = {},
  ): GpaRuleVersion => ({
    version_no: 3,
    treatments: { ...completeTreatments, ...overrides } as never,
  });

  const refusalOf = (fn: () => unknown): GpaRuleError => {
    try {
      fn();
    } catch (error) {
      if (error instanceof GpaRuleError) return error;
      throw error;
    }
    throw new Error('expected a GpaRuleError');
  };

  it('FR-008 accepts a rule that states every required element and returns it unchanged', () => {
    const complete = rule();
    expect(assertGpaRuleComplete(complete)).toBe(complete);
  });

  it('FR-008 refuses a rule with no repeat treatment and names the missing element', () => {
    const error = refusalOf(() =>
      assertGpaRuleComplete(rule({ repeats: undefined })),
    );
    expect(error.code).toBe('GPA.RULE.INCOMPLETE');
    expect(error.missing).toEqual(['repeats']);
    expect(error.message).toContain('repeats');
  });

  it('FR-008 lists every missing element, in FR-007 order, and never defaults one', () => {
    const error = refusalOf(() =>
      assertGpaRuleComplete(
        rule({ transfer: '  ', amnesty: null, rounding: undefined }),
      ),
    );
    expect(error.missing).toEqual(['transfer', 'amnesty', 'rounding']);
  });

  it('FR-008 refuses the calculation when no rule version is in force', () => {
    const error = refusalOf(() => assertGpaRuleComplete(null));
    expect(error.code).toBe('GPA.RULE.MISSING');
    expect(error.missing).toEqual([]);
  });

  it('FR-008 requires exactly the FR-007 element set', () => {
    expect([...GPA_RULE_REQUIRED_ELEMENTS]).toEqual([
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
    ]);
  });
});
