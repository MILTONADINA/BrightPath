import {
  assertTvetEvidenceBinding,
  assertTvetProgrammeReference,
  planTvetUnitVersion,
} from './tvet-competency-unit-version';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return 'none';
};

describe('FR-015 units before programme assembly; programmes own exact references', () => {
  it('BP-TERTIARY-COMPETENCY-UNIT-VERSION-001 FR-015: a unit version is planned with no programme at all', () => {
    const plan = planTvetUnitVersion(
      {
        unitKey: 'U1',
        ruleVersionId: 'rule-1',
        learningOutcomes: [],
        components: ['theory', 'practical'],
        requiredEvidence: [],
        hours: null,
        provenance: { source: 'x', reference: 'y' },
        baseVersion: null,
      },
      {
        organizationId: 'org-1',
        rule: tvetRuleFixture(),
        ruleOrganizationId: 'org-1',
        latest: null,
      },
    );
    expect(plan.versionNo).toBe(1);
  });
  it('BP-TERTIARY-COMPETENCY-UNIT-VERSION-001 FR-015: a programme may only reference a unit version of its own leaf school', () => {
    expect(
      code(() =>
        assertTvetProgrammeReference(
          { organizationId: 'org-1' },
          { organizationId: 'org-1' },
        ),
      ),
    ).toBe('none');
    expect(
      code(() =>
        assertTvetProgrammeReference(
          { organizationId: 'org-1' },
          { organizationId: 'org-2' },
        ),
      ),
    ).toBe('COMPETENCY.UNIT_WRONG_SCHOOL_REFERENCE');
    expect(
      code(() =>
        assertTvetProgrammeReference(
          { organizationId: 'org-1' },
          { organizationId: null },
        ),
      ),
    ).toBe('COMPETENCY.UNIT_WRONG_SCHOOL_REFERENCE');
  });
  it('BP-TERTIARY-COMPETENCY-UNIT-VERSION-001 FR-015: earlier evidence is never reclassified under a newer version', () => {
    expect(code(() => assertTvetEvidenceBinding('uv-1', 'uv-2'))).toBe(
      'COMPETENCY.UNIT_VERSION_CONFLICT',
    );
  });
});
