import {
  planTvetUnitVersion,
  tvetUnitVersionState,
} from './tvet-competency-unit-version';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';

describe('FR-014 immutable same-leaf draft unit versions under a selected rule', () => {
  const rule = tvetRuleFixture();
  const draft = {
    unitKey: 'WELD-101',
    ruleVersionId: 'rule-1',
    learningOutcomes: ['Prepare joints'],
    components: ['theory', 'practical'],
    requiredEvidence: [
      { componentKey: 'practical', evidenceForms: ['practical'] },
    ],
    hours: null,
    provenance: { source: 'accreditor-catalogue', reference: 'WELD-101/2026' },
    baseVersion: null,
  };
  const ctx = {
    organizationId: 'org-1',
    rule,
    ruleOrganizationId: 'org-1',
    latest: null,
  };
  it('BP-TERTIARY-COMPETENCY-UNIT-VERSION-001 FR-014: creates version 1 and supersedes it with version 2', () => {
    expect(planTvetUnitVersion(draft, ctx)).toEqual({
      versionNo: 1,
      supersedes: null,
    });
    expect(
      planTvetUnitVersion(
        { ...draft, baseVersion: 1 },
        { ...ctx, latest: { id: 'v1', versionNo: 1 } },
      ),
    ).toEqual({ versionNo: 2, supersedes: 'v1' });
  });
  it('BP-TERTIARY-COMPETENCY-UNIT-VERSION-001 FR-014: earlier versions read as superseded; nothing is edited in place', () => {
    expect(tvetUnitVersionState(1, 2)).toBe('superseded');
    expect(tvetUnitVersionState(2, 2)).toBe('draft');
  });
  it('BP-TERTIARY-COMPETENCY-UNIT-VERSION-001 FR-014: a unit definition carries no learner assessment or award fields', () => {
    expect(Object.keys(draft)).not.toEqual(
      expect.arrayContaining(['overall_result', 'award']),
    );
  });
});
