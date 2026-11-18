/**
 * FR-007 (BP-BLUEPRINT-0582-001): the GPA rule version states included
 * publication states and periods, attempted versus earned credits,
 * transfer/equivalency, failed/withdrawn/incomplete treatment, repeats,
 * academic amnesty, programme changes and rounding. The portal checklist offers
 * exactly those elements with exactly the backend's accepted values.
 */
import { describe, it, expect } from 'vitest';
import { GPA_RULE_ELEMENTS, GPA_RULE_VALUES } from '@/lib/api/transcript-gpa-config';
import { completeTreatments, ELEMENT_LABELS, missingElements, valueLabel, VALUE_LABELS } from './gpaRuleTreatments';

const FULL = {
  publication_states: 'published',
  periods: 'all_terms',
  attempted_vs_earned: 'earned_credits',
  transfer: 'exclude',
  failed: 'include_zero',
  withdrawn: 'exclude',
  incomplete: 'exclude',
  repeats: 'latest_attempt',
  amnesty: 'none',
  programme_change: 'carry_forward',
  rounding: 'half_up_2dp',
};

describe('FR-007 GPA rule elements', () => {
  it('lists every FR-007 treatment element in the backend order', () => {
    expect([...GPA_RULE_ELEMENTS]).toEqual([
      'publication_states', 'periods', 'attempted_vs_earned', 'transfer', 'failed', 'withdrawn',
      'incomplete', 'repeats', 'amnesty', 'programme_change', 'rounding',
    ]);
    expect(Object.keys(ELEMENT_LABELS).sort()).toEqual([...GPA_RULE_ELEMENTS].sort());
  });

  it('gives every accepted value a human label', () => {
    for (const element of GPA_RULE_ELEMENTS) {
      for (const value of GPA_RULE_VALUES[element]) expect(VALUE_LABELS[value]).toBeTruthy();
    }
    expect(valueLabel('unknown_value')).toBe('unknown_value');
  });

  it('builds the rule only when every element has an accepted value', () => {
    expect(completeTreatments(FULL)).toEqual(FULL);
    expect(missingElements(FULL)).toEqual([]);
    const { amnesty: _amnesty, ...withoutAmnesty } = FULL;
    expect(completeTreatments(withoutAmnesty)).toBeNull();
    expect(missingElements(withoutAmnesty)).toEqual(['amnesty']);
  });

  it('treats an out-of-vocabulary value as unstated', () => {
    expect(missingElements({ ...FULL, repeats: 'best_attempt' })).toEqual(['repeats']);
    expect(completeTreatments({ ...FULL, periods: 'last_two_terms' })).toBeNull();
  });

  it('follows each chosen value exactly, with no extra keys', () => {
    const second = { ...FULL, attempted_vs_earned: 'attempted_credits', repeats: 'all_attempts', transfer: 'include' };
    expect(completeTreatments(second)).toEqual(second);
    expect(Object.keys(completeTreatments(second)!)).toHaveLength(11);
  });
});
