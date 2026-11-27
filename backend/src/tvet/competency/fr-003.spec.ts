import {
  assertTvetDurationRequirements,
  tvetDurationProgress,
} from './tvet-competency-hours';

describe('FR-003 explicit hours with units and source rule, no fallback', () => {
  const keys = ['theory', 'practical'];
  it('BP-BLUEPRINT-0611-001 FR-003 declared requirements carry units and the source rule version', () => {
    const reqs = [
      {
        componentKey: 'theory',
        required: 25,
        unit: 'hours' as const,
        sourceRuleVersionId: 'rule-1',
      },
      {
        componentKey: 'practical',
        required: 110,
        unit: 'hours' as const,
        sourceRuleVersionId: 'rule-1',
      },
    ];
    expect(() =>
      assertTvetDurationRequirements(reqs, keys, 'rule-1'),
    ).not.toThrow();
    const p = tvetDurationProgress(keys, reqs, [
      { componentKey: 'practical', observed: 30, unit: 'hours' },
    ]);
    expect(p).toEqual([
      {
        componentKey: 'theory',
        required: 25,
        observed: null,
        unit: 'hours',
        sourceRuleVersionId: 'rule-1',
      },
      {
        componentKey: 'practical',
        required: 110,
        observed: 30,
        unit: 'hours',
        sourceRuleVersionId: 'rule-1',
      },
    ]);
  });
  it('BP-BLUEPRINT-0611-001 FR-003 a missing duration rule yields no value, never 40/80 or 0', () => {
    const p = tvetDurationProgress(keys, null, [
      { componentKey: 'theory', observed: 12, unit: 'hours' },
    ]);
    expect(Array.from(p).length).toBeGreaterThan(0);
    for (const row of p) {
      expect(row.required).toBeNull();
      expect(row.observed).toBeNull();
      expect(row.unit).toBeNull();
    }
  });
  it('BP-BLUEPRINT-0611-001 FR-003 a requirement without a unit, from another rule, or for an unknown component is refused', () => {
    const bad = (over: object) => () =>
      assertTvetDurationRequirements(
        [
          {
            componentKey: 'theory',
            required: 1,
            unit: 'hours',
            sourceRuleVersionId: 'rule-1',
            ...over,
          } as never,
        ],
        keys,
        'rule-1',
      );
    expect(bad({ unit: 'credits' })).toThrow();
    expect(bad({ sourceRuleVersionId: 'rule-2' })).toThrow();
    expect(bad({ componentKey: 'oral' })).toThrow();
  });
  it('BP-BLUEPRINT-0611-001 FR-003 observed time in a different unit is not converted', () => {
    const p = tvetDurationProgress(
      ['theory'],
      [
        {
          componentKey: 'theory',
          required: 2,
          unit: 'days',
          sourceRuleVersionId: 'r',
        },
      ],
      [{ componentKey: 'theory', observed: 16, unit: 'hours' }],
    );
    expect(p[0].observed).toBeNull();
  });
});
