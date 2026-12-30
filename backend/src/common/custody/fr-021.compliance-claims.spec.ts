import {
  EffectiveRule,
  claimableResidency,
  effectiveRuleValue,
  isSpecificEvidence,
  stripProtectedFields,
} from './compliance-claim.policy';

const at = new Date('2026-11-10T00:00:00Z');

describe('FR-021 compliance claims need specific evidence', () => {
  it('a data_region change without a migration receipt changes no residency claim', () => {
    expect(
      claimableResidency('af-south-1', {
        migratedRegion: null,
        receiptId: null,
      }),
    ).toBeNull();
    expect(
      claimableResidency('af-south-1', {
        migratedRegion: 'eu-west-1',
        receiptId: 'r1',
      }),
    ).toBeNull();
    expect(
      claimableResidency('eu-west-1', {
        migratedRegion: 'eu-west-1',
        receiptId: 'r1',
      }),
    ).toBe('eu-west-1');
  });

  const rule: EffectiveRule = {
    kind: 'BREACH_DEADLINE',
    scope: { country: 'XX' },
    value: 3,
    effectiveFrom: new Date('2026-01-01T00:00:00Z'),
    effectiveUntil: null,
    approvedBy: 'counsel',
  };

  it('no effective rule means no value (no sample constant)', () => {
    expect(
      effectiveRuleValue([], 'BREACH_DEADLINE', { country: 'XX' }, at),
    ).toBeNull();
    expect(
      effectiveRuleValue([rule], 'LEAVE', { country: 'XX' }, at),
    ).toBeNull();
    expect(
      effectiveRuleValue([rule], 'BREACH_DEADLINE', { country: 'YY' }, at),
    ).toBeNull();
  });

  it('an unapproved or ambiguous rule yields no value', () => {
    expect(
      effectiveRuleValue(
        [{ ...rule, approvedBy: '' }],
        'BREACH_DEADLINE',
        { country: 'XX' },
        at,
      ),
    ).toBeNull();
    expect(
      effectiveRuleValue(
        [rule, { ...rule, value: 5 }],
        'BREACH_DEADLINE',
        { country: 'XX' },
        at,
      ),
    ).toBeNull();
  });

  it('an effective approved rule yields its value; employer scope must match', () => {
    expect(
      effectiveRuleValue([rule], 'BREACH_DEADLINE', { country: 'XX' }, at),
    ).toBe(3);
    const emp = {
      ...rule,
      kind: 'NOTICE' as const,
      scope: { country: 'XX', employer: 'e1' },
    };
    expect(
      effectiveRuleValue(
        [emp],
        'NOTICE',
        { country: 'XX', employer: 'e2' },
        at,
      ),
    ).toBeNull();
    expect(
      effectiveRuleValue(
        [emp],
        'NOTICE',
        { country: 'XX', employer: 'e1' },
        at,
      ),
    ).toBe(3);
  });

  it('generic law names and wildcards are not specific evidence', () => {
    expect(isSpecificEvidence('GDPR')).toBe(false);
    expect(isSpecificEvidence('*.example.com')).toBe(false);
    expect(isSpecificEvidence('')).toBe(false);
    expect(isSpecificEvidence('DPA-2026-11-signed-ref-17')).toBe(true);
  });

  it('protected fields are absent from intake packets without field authority', () => {
    const packet = { name: 'A', religion: 'x', disability: 'y' };
    expect(
      stripProtectedFields(packet, ['religion', 'disability'], new Set()),
    ).toEqual({ name: 'A' });
    expect(
      stripProtectedFields(
        packet,
        ['religion', 'disability'],
        new Set(['disability']),
      ),
    ).toEqual({ name: 'A', disability: 'y' });
  });
});
