import { tvetCompetenceEstablished } from './tvet-competency-hours';
import { deriveTvetCompetency } from './tvet-competency-derivation';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';

describe('FR-004 hours or attendance never prove competence', () => {
  it('BP-BLUEPRINT-0611-001 FR-004 full hours and perfect attendance without assessed components is not competence', () => {
    const d = deriveTvetCompetency(tvetRuleFixture(), []);
    expect(
      tvetCompetenceEstablished({
        derivationState: d.state,
        derivationClass: d.resultClass,
        durations: [
          {
            componentKey: 'theory',
            required: 40,
            observed: 400,
            unit: 'hours',
            sourceRuleVersionId: 'rule-1',
          },
          {
            componentKey: 'practical',
            required: 80,
            observed: 800,
            unit: 'hours',
            sourceRuleVersionId: 'rule-1',
          },
        ],
        attendanceRate: 1,
      }),
    ).toBe(false);
  });
  it('BP-BLUEPRINT-0611-001 FR-004 only an assessed competent derivation establishes competence', () => {
    expect(
      tvetCompetenceEstablished({
        derivationState: 'assessed',
        derivationClass: 'competent',
        attendanceRate: 0,
      }),
    ).toBe(true);
    expect(
      tvetCompetenceEstablished({
        derivationState: 'pending',
        derivationClass: null,
        attendanceRate: 1,
      }),
    ).toBe(false);
  });
});
