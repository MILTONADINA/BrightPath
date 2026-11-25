import { deriveTvetCompetency } from './tvet-competency-derivation';
import {
  summarizeTvetProgress,
  TVET_PROGRESS_FORMULA,
} from './tvet-competency-progress-summary';
import { TVET_COMPETENCY_COUNT_KEYS } from './tvet-competency-states';
import {
  tvetOutcomeFixture as o,
  tvetRuleFixture,
} from './tvet-competency-fixtures.spec-helper';

describe('FR-011 exact denominator, rule version, per-state counts and stated formula', () => {
  const rule = tvetRuleFixture();
  const row = (
    unitKey: string,
    outcomes: ReturnType<typeof o>[],
    awaited = {},
  ) => ({
    unitKey,
    unitVersionId: `${unitKey}-v1`,
    derivation: deriveTvetCompetency(rule, outcomes, awaited),
  });
  it('BP-BLUEPRINT-0615-001 FR-011 separates every state and never treats missing as failure', () => {
    const s = summarizeTvetProgress([
      row('u1', [o('theory', 'C'), o('practical', 'C')]),
      row('u2', [o('theory', 'NYC'), o('practical', 'C')]),
      row('u3', []),
      row('u4', [o('theory', 'C')], { practical: 'missing' }),
      row('u5', [o('theory', 'C')], { practical: 'pending' }),
      row('u6', [
        o('theory', 'C'),
        o('theory', 'NYC', { assessorId: 'a2' }),
        o('practical', 'C'),
      ]),
      row('u7', [o('theory', 'C'), o('practical', 'C', { invalidated: true })]),
    ]);
    expect(s.denominator).toBe(7);
    expect(s.counts).toEqual({
      competent: 1,
      notYetCompetent: 1,
      unassessed: 1,
      missing: 1,
      pending: 1,
      conflicted: 1,
      invalidated: 1,
    });
    expect(s.ruleVersionIds).toEqual(['rule-1']);
    expect(s.percentage).toBe(14.2);
    expect(s.formula).toBe(TVET_PROGRESS_FORMULA);
  });
  it('BP-BLUEPRINT-0615-001 FR-011 the Blueprint 25/18 example is reproduced by the formula', () => {
    const rows = Array.from({ length: 25 }, (_, i) =>
      row(`u${i}`, i < 18 ? [o('theory', 'C'), o('practical', 'C')] : []),
    );
    const s = summarizeTvetProgress(rows);
    expect(s.counts.competent).toBe(18);
    expect(s.counts.unassessed).toBe(7);
    expect(s.percentage).toBe(72);
  });
  it('BP-BLUEPRINT-0615-001 FR-011 an empty programme has no percentage and says no competencies are defined', () => {
    const s = summarizeTvetProgress([]);
    expect(s).toMatchObject({
      denominator: 0,
      percentage: null,
      emptyReason: 'no_competencies_defined',
    });
  });
  it('BP-BLUEPRINT-0615-001 FR-011 counts always sum to the denominator (SC-003)', () => {
    const variants = [
      [],
      [o('theory', 'C')],
      [o('theory', 'C'), o('practical', 'NYC')],
    ];
    for (let n = 0; n < 30; n += 1) {
      const rows = Array.from({ length: n }, (_, i) =>
        row(`u${i}`, variants[i % variants.length]),
      );
      const s = summarizeTvetProgress(rows);
      const sum = TVET_COMPETENCY_COUNT_KEYS.reduce(
        (acc, k) => acc + s.counts[k],
        0,
      );
      expect(sum).toBe(s.denominator);
    }
  });
});
