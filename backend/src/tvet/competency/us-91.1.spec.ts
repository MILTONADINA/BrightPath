import { deriveTvetCompetency } from './tvet-competency-derivation';
import { legacyTvetStoredOverallResult } from './tvet-competency-legacy-projection';
import { summarizeTvetProgress } from './tvet-competency-progress-summary';
import {
  tvetOutcomeFixture as o,
  tvetRuleFixture,
} from './tvet-competency-fixtures.spec-helper';

describe('US-91.1 unassessed, missing, pending, conflicted and invalidated stay distinct', () => {
  const rule = tvetRuleFixture();
  it('BP-BLUEPRINT-0610-001 US-91.1: Scenario: missing, pending and invalidated evidence is never counted Not Yet Competent', () => {
    const rows = [
      deriveTvetCompetency(rule, [o('theory', 'C')], { practical: 'missing' }),
      deriveTvetCompetency(rule, [o('theory', 'C')], { practical: 'pending' }),
      deriveTvetCompetency(rule, [
        o('theory', 'C'),
        o('practical', 'C', { invalidated: true }),
      ]),
    ].map((derivation, i) => ({
      unitKey: `u${i}`,
      unitVersionId: `v${i}`,
      derivation,
    }));
    const s = summarizeTvetProgress(rows);
    expect(s.counts.notYetCompetent).toBe(0);
    expect(s.counts).toMatchObject({ missing: 1, pending: 1, invalidated: 1 });
    for (const r of rows) expect(r.derivation.result).toBeNull();
  });
  it('BP-BLUEPRINT-0610-001 US-91.1: Scenario: creating an assessment record does not default to failure', () => {
    expect(legacyTvetStoredOverallResult(undefined, undefined)).toBe(
      'unassessed',
    );
    expect(deriveTvetCompetency(rule, []).state).toBe('unassessed');
  });
});
