import { deriveTvetCompetency } from './tvet-competency-derivation';
import { planTvetUnitVersion } from './tvet-competency-unit-version';
import {
  tvetOutcomeFixture as o,
  tvetRuleFixture,
} from './tvet-competency-fixtures.spec-helper';

describe('US-91.8 immutable unit versions authored before programme assembly', () => {
  it('BP-TERTIARY-COMPETENCY-UNIT-VERSION-001 US-91.8: Scenario: units under two accreditor fixtures, one practical-only, insert no universal vocabulary', () => {
    const accreditorA = tvetRuleFixture({
      id: 'A',
      vocabulary: {
        competent: ['Competent'],
        notYetCompetent: ['Not Yet Competent'],
      },
    });
    const accreditorB = tvetRuleFixture({
      id: 'B',
      vocabulary: {
        competent: ['Achieved'],
        notYetCompetent: ['Not Achieved'],
      },
      components: [{ key: 'practical', evidenceForms: ['practical'] }],
      composition: { kind: 'all', components: ['practical'] },
      accommodations: [],
    });
    const base = {
      learningOutcomes: ['lo'],
      requiredEvidence: [],
      hours: null,
      provenance: { source: 's', reference: 'r' },
      baseVersion: null,
    };
    const a = planTvetUnitVersion(
      {
        ...base,
        unitKey: 'A1',
        ruleVersionId: 'A',
        components: ['theory', 'practical'],
      },
      {
        organizationId: 'o',
        rule: accreditorA,
        ruleOrganizationId: 'o',
        latest: null,
      },
    );
    const b = planTvetUnitVersion(
      { ...base, unitKey: 'B1', ruleVersionId: 'B', components: ['practical'] },
      {
        organizationId: 'o',
        rule: accreditorB,
        ruleOrganizationId: 'o',
        latest: null,
      },
    );
    expect([a.versionNo, b.versionNo]).toEqual([1, 1]);
    const dB = deriveTvetCompetency(accreditorB, [
      o('practical', 'Achieved', { ruleVersionId: 'B' }),
    ]);
    expect(dB.result).toBe('Achieved');
    expect(dB.result).not.toBe('competent');
  });
});
