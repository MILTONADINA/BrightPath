import {
  admitVariantForInstitution,
  checkDistinctActors,
  checkSupersede,
  normaliseLabel,
  parseEffectiveDate,
  validateLevels,
} from './graph-locale-policy-policy-helper';

/**
 * BPA-LOCALE-POLICY D2: the non-activating policy helper is pure and carries no
 * default curriculum, legal value or authority.
 */
describe('graph-locale-policy-policy-helper (D2, non-activating)', () => {
  it('normalises labels with NFC, trimming and whitespace collapse', () => {
    expect(normaliseLabel('  Social   Studies ')).toBe('social studies');
    expect(normaliseLabel('école')).toBe(normaliseLabel('école'));
  });

  it('accepts only real ISO calendar dates', () => {
    expect(parseEffectiveDate('2027-02-28').ok).toBe(true);
    expect(parseEffectiveDate('2027-02-30').ok).toBe(false);
    expect(parseEffectiveDate('28/02/2027').ok).toBe(false);
  });

  it('refuses empty and duplicate-ordinal level lists', () => {
    expect(validateLevels([])).toEqual({ ok: false, refusal: 'LEVELS_EMPTY' });
    expect(
      validateLevels([
        { code: 'A', name: 'a', ordinal: 1 },
        { code: 'B', name: 'b', ordinal: 1 },
      ]),
    ).toEqual({ ok: false, refusal: 'LEVEL_ORDINAL_DUPLICATE' });
  });

  it('supersede requires the current version as reviewed', () => {
    const current = {
      id: 'x',
      version_no: 3,
      status: 'current',
      effective_from: '2027-01-01',
    };
    expect(checkSupersede(current, 3, '2028-01-01')).toEqual({
      ok: true,
      value: { nextVersionNo: 4 },
    });
    expect(
      checkSupersede({ ...current, status: 'superseded' }, 3, '2028-01-01'),
    ).toEqual({
      ok: false,
      refusal: 'VERSION_NOT_CURRENT',
    });
  });

  it('has no default variant: nothing is admitted without an explicit decision', () => {
    expect(
      admitVariantForInstitution(
        {
          id: 'v',
          kind: 'curriculum',
          institution_types: ['primary_school'],
          admitted_by_decision: null,
          status: 'admitted',
        },
        'primary_school',
      ).ok,
    ).toBe(false);
  });

  it('approve and execute must be distinct actors', () => {
    expect(checkDistinctActors('a', 'a').ok).toBe(false);
    expect(checkDistinctActors('a', 'b').ok).toBe(true);
  });
});
