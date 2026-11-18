import { deriveTvetCompetency } from './tvet-competency-derivation';
import {
  tvetOutcomeFixture as o,
  tvetRuleFixture,
} from './tvet-competency-fixtures.spec-helper';

describe('FR-001 distinct competency states', () => {
  const rule = tvetRuleFixture();
  it('no evidence is unassessed, never a failure value', () => {
    const d = deriveTvetCompetency(rule, []);
    expect(d.state).toBe('unassessed');
    expect(d.result).toBeNull();
    expect(d.resultClass).toBeNull();
  });
  it('awaited evidence is pending and missing evidence is missing', () => {
    expect(
      deriveTvetCompetency(rule, [o('theory', 'C')], { practical: 'pending' })
        .state,
    ).toBe('pending');
    expect(
      deriveTvetCompetency(rule, [o('theory', 'C')], { practical: 'missing' })
        .state,
    ).toBe('missing');
  });
  it('disagreeing assessors give conflicted and no derivation', () => {
    const d = deriveTvetCompetency(rule, [
      o('theory', 'C', { assessorId: 'a1' }),
      o('theory', 'NYC', { assessorId: 'a2' }),
      o('practical', 'C'),
    ]);
    expect(d.state).toBe('conflicted');
    expect(d.result).toBeNull();
  });
  it('voided evidence is invalidated and retained, not failed', () => {
    const d = deriveTvetCompetency(rule, [
      o('theory', 'C'),
      o('practical', 'C', { invalidated: true }),
    ]);
    expect(d.state).toBe('invalidated');
    expect(d.resultClass).toBeNull();
    expect(d.componentOutcomeIds).toHaveLength(2);
  });
  it('assessed outcome uses the accreditor vocabulary value', () => {
    const r = tvetRuleFixture({
      vocabulary: {
        competent: ['Achieved'],
        notYetCompetent: ['Not Achieved'],
      },
    });
    const d = deriveTvetCompetency(r, [
      o('theory', 'Achieved'),
      o('practical', 'Not Achieved'),
    ]);
    expect(d).toMatchObject({ state: 'assessed', result: 'Not Achieved' });
  });
});
