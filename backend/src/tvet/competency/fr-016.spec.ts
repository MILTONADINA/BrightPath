import { planTvetUnitVersion } from './tvet-competency-unit-version';
import {
  resolveTvetCompetencyReplay,
  tvetCompetencyRequestDigest,
} from './tvet-competency-intent';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (
      (e as { code?: string }).code ??
      ((e as { getResponse?: () => { code?: string } }).getResponse?.() ?? {})
        .code
    );
  }
  return 'none';
};

describe('FR-016 provenance, school, compatibility, stale base, concurrency, replay', () => {
  const rule = tvetRuleFixture();
  const draft = {
    unitKey: 'U1',
    ruleVersionId: 'rule-1',
    learningOutcomes: ['o'],
    components: ['theory', 'practical'],
    requiredEvidence: [],
    hours: null,
    provenance: { source: 'catalogue', reference: 'U1' },
    baseVersion: null as number | null,
  };
  const ctx = {
    organizationId: 'org-1',
    rule,
    ruleOrganizationId: 'org-1',
    latest: null as { id: string; versionNo: number } | null,
  };
  it('BP-TERTIARY-COMPETENCY-UNIT-VERSION-001 FR-016: missing provenance is refused', () => {
    expect(
      code(() => planTvetUnitVersion({ ...draft, provenance: null }, ctx)),
    ).toBe('COMPETENCY.UNIT_PROVENANCE_MISSING');
  });
  it('BP-TERTIARY-COMPETENCY-UNIT-VERSION-001 FR-016: a rule from another leaf school is a wrong-school reference', () => {
    expect(
      code(() =>
        planTvetUnitVersion(draft, { ...ctx, ruleOrganizationId: 'org-2' }),
      ),
    ).toBe('COMPETENCY.UNIT_WRONG_SCHOOL_REFERENCE');
  });
  it('BP-TERTIARY-COMPETENCY-UNIT-VERSION-001 FR-016: components or evidence the rule does not allow are incompatible', () => {
    expect(
      code(() =>
        planTvetUnitVersion({ ...draft, components: ['practical'] }, ctx),
      ),
    ).toBe('COMPETENCY.UNIT_INCOMPATIBLE');
    expect(
      code(() =>
        planTvetUnitVersion(
          {
            ...draft,
            requiredEvidence: [
              { componentKey: 'practical', evidenceForms: ['written'] },
            ],
          },
          ctx,
        ),
      ),
    ).toBe('COMPETENCY.UNIT_INCOMPATIBLE');
  });
  it('BP-TERTIARY-COMPETENCY-UNIT-VERSION-001 FR-016: a stale base or a concurrent supersession is a stale-base conflict', () => {
    const latest = { id: 'v2', versionNo: 2 };
    expect(
      code(() =>
        planTvetUnitVersion({ ...draft, baseVersion: 1 }, { ...ctx, latest }),
      ),
    ).toBe('COMPETENCY.UNIT_VERSION_STALE_BASE');
    expect(
      code(() =>
        planTvetUnitVersion(
          { ...draft, baseVersion: null },
          { ...ctx, latest },
        ),
      ),
    ).toBe('COMPETENCY.UNIT_VERSION_STALE_BASE');
  });
  it('BP-TERTIARY-COMPETENCY-UNIT-VERSION-001 FR-016: replay with the same intent preserves exactly one version', () => {
    const digest = tvetCompetencyRequestDigest(
      'unit_version.create',
      { unit_key: 'U1' },
      { ...draft, intent_id: 'i1' },
    );
    const stored = { id: 'v1', request_digest: digest };
    expect(resolveTvetCompetencyReplay(stored, digest)).toBe(stored);
    const other = tvetCompetencyRequestDigest(
      'unit_version.create',
      { unit_key: 'U1' },
      { ...draft, learningOutcomes: ['x'], intent_id: 'i1' },
    );
    expect(code(() => resolveTvetCompetencyReplay(stored, other))).toBe(
      'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    );
  });
  it('BP-TERTIARY-COMPETENCY-UNIT-VERSION-001 FR-016: no hours or vocabulary is inserted when the draft declares none', () => {
    const plan = planTvetUnitVersion(draft, ctx);
    expect(plan).toEqual({ versionNo: 1, supersedes: null });
  });
});
