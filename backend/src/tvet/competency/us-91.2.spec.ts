import { tvetDurationProgress } from './tvet-competency-hours';
import { planTvetUnitVersion } from './tvet-competency-unit-version';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';

describe('US-91.2 versioned components, evidence and hours without example defaults', () => {
  it('BP-BLUEPRINT-0611-001 US-91.2: Scenario: a plan with different theory and practical hours uses no 40/80 fallback', () => {
    const rule = tvetRuleFixture();
    const hours = [
      {
        componentKey: 'theory',
        required: 12,
        unit: 'hours' as const,
        sourceRuleVersionId: 'rule-1',
      },
      {
        componentKey: 'practical',
        required: 3,
        unit: 'days' as const,
        sourceRuleVersionId: 'rule-1',
      },
    ];
    expect(
      planTvetUnitVersion(
        {
          unitKey: 'U2',
          ruleVersionId: 'rule-1',
          learningOutcomes: ['x'],
          components: ['theory', 'practical'],
          requiredEvidence: [],
          hours,
          provenance: { source: 's', reference: 'r' },
          baseVersion: null,
        },
        { organizationId: 'o', rule, ruleOrganizationId: 'o', latest: null },
      ).versionNo,
    ).toBe(1);
    const p = tvetDurationProgress(['theory', 'practical'], hours, []);
    expect(p.map((r) => [r.required, r.unit])).toEqual([
      [12, 'hours'],
      [3, 'days'],
    ]);
    expect(p.map((r) => r.required)).not.toContain(40);
    expect(p.map((r) => r.required)).not.toContain(80);
  });
  it('BP-BLUEPRINT-0611-001 US-91.2: no duration rule leaves every requirement empty', () => {
    expect(
      tvetDurationProgress(['theory'], null, []).every(
        (r) => r.required === null,
      ),
    ).toBe(true);
  });
});
