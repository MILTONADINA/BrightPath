import { ErrorCode } from '../../common/errors/error-codes';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';
import {
  assertTvetEvidenceBinding,
  assertTvetProgrammeReference,
  planTvetUnitVersion,
  tvetUnitVersionState,
  type TvetUnitVersionDraft,
} from './tvet-competency-unit-version';

const rule = tvetRuleFixture();
const draft = (
  over: Partial<TvetUnitVersionDraft> = {},
): TvetUnitVersionDraft => ({
  unitKey: 'u1',
  ruleVersionId: 'rule-1',
  learningOutcomes: ['lo'],
  components: ['theory', 'practical'],
  requiredEvidence: [{ componentKey: 'theory', evidenceForms: ['written'] }],
  hours: null,
  provenance: { source: 's', reference: 'r' },
  baseVersion: null,
  ...over,
});
const ctx = (over: Record<string, unknown> = {}) => ({
  organizationId: 'org1',
  rule,
  ruleOrganizationId: 'org1',
  latest: null,
  ...over,
});
const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as { code: string }).code;
  }
  return null;
};

describe('planTvetUnitVersion', () => {
  it('plans version 1, then a superseding version from the latest base', () => {
    expect(planTvetUnitVersion(draft(), ctx())).toEqual({
      versionNo: 1,
      supersedes: null,
    });
    expect(
      planTvetUnitVersion(
        draft({ baseVersion: 2 }),
        ctx({ latest: { id: 'uv2', versionNo: 2 } }),
      ),
    ).toEqual({ versionNo: 3, supersedes: 'uv2' });
  });

  it.each([
    ['null', null],
    ['blank source', { source: ' ', reference: 'r' }],
    ['blank reference', { source: 's', reference: '' }],
  ])('refuses missing provenance (%s)', (_n, provenance) => {
    expect(code(() => planTvetUnitVersion(draft({ provenance }), ctx()))).toBe(
      ErrorCode.COMPETENCY_UNIT_PROVENANCE_MISSING,
    );
  });

  it('refuses a rule of another school or a mismatching rule id', () => {
    expect(
      code(() =>
        planTvetUnitVersion(draft(), ctx({ ruleOrganizationId: 'x' })),
      ),
    ).toBe(ErrorCode.COMPETENCY_UNIT_WRONG_SCHOOL_REFERENCE);
    expect(
      code(() => planTvetUnitVersion(draft({ ruleVersionId: 'other' }), ctx())),
    ).toBe(ErrorCode.COMPETENCY_UNIT_WRONG_SCHOOL_REFERENCE);
  });

  it.each([
    ['empty', []],
    ['duplicate', ['theory', 'theory']],
    ['subset', ['theory']],
    ['unknown', ['theory', 'oral']],
  ])('refuses incompatible components (%s)', (_n, components) => {
    expect(code(() => planTvetUnitVersion(draft({ components }), ctx()))).toBe(
      ErrorCode.COMPETENCY_UNIT_INCOMPATIBLE,
    );
  });

  it.each([
    [
      'unknown component',
      [{ componentKey: 'zzz', evidenceForms: ['written'] }],
    ],
    ['no forms', [{ componentKey: 'theory', evidenceForms: [] }]],
    [
      'forbidden form',
      [{ componentKey: 'theory', evidenceForms: ['practical'] }],
    ],
  ])(
    'refuses required evidence the rule does not permit (%s)',
    (_n, requiredEvidence) => {
      expect(
        code(() => planTvetUnitVersion(draft({ requiredEvidence }), ctx())),
      ).toBe(ErrorCode.COMPETENCY_UNIT_INCOMPATIBLE);
    },
  );

  it('refuses a base version that is not the latest', () => {
    expect(
      code(() =>
        planTvetUnitVersion(
          draft({ baseVersion: null }),
          ctx({ latest: { id: 'uv1', versionNo: 1 } }),
        ),
      ),
    ).toBe(ErrorCode.COMPETENCY_UNIT_VERSION_STALE_BASE);
  });
});

describe('unit version helpers', () => {
  it('derives superseded only from a later version', () => {
    expect(tvetUnitVersionState(1, 2)).toBe('superseded');
    expect(tvetUnitVersionState(2, 2)).toBe('draft');
  });

  it('requires the programme and unit version in the same school', () => {
    expect(() =>
      assertTvetProgrammeReference(
        { organizationId: 'a' },
        { organizationId: 'a' },
      ),
    ).not.toThrow();
    expect(
      code(() =>
        assertTvetProgrammeReference(
          { organizationId: 'a' },
          { organizationId: 'b' },
        ),
      ),
    ).toBe(ErrorCode.COMPETENCY_UNIT_WRONG_SCHOOL_REFERENCE);
    expect(
      code(() =>
        assertTvetProgrammeReference(
          { organizationId: 'a' },
          { organizationId: null },
        ),
      ),
    ).toBe(ErrorCode.COMPETENCY_UNIT_WRONG_SCHOOL_REFERENCE);
  });

  it('never re-reads evidence under another unit version', () => {
    expect(() => assertTvetEvidenceBinding('v1', 'v1')).not.toThrow();
    expect(code(() => assertTvetEvidenceBinding('v1', 'v2'))).toBe(
      ErrorCode.COMPETENCY_UNIT_VERSION_CONFLICT,
    );
  });
});
