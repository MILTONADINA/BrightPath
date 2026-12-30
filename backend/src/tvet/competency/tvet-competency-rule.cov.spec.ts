import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertTvetCompetencyRuleValid,
  TvetCompetencyRuleVersion,
} from './tvet-competency-rule';

const valid = (): TvetCompetencyRuleVersion => ({
  id: 'r1',
  version: 1,
  vocabulary: { competent: ['C'], notYetCompetent: ['NYC'] },
  components: [
    { key: 'a', evidenceForms: ['written'] },
    { key: 'b', evidenceForms: ['oral'] },
  ],
  composition: { kind: 'all', components: ['a', 'b'] },
  accommodations: [],
  assessorAuthority: {
    requireQualification: false,
    requireIndependence: false,
    requireSecondAssessor: false,
  },
  attemptPolicy: null,
  awardRule: null,
});

function refusal(mut: (r: TvetCompetencyRuleVersion) => void): string {
  const r = valid();
  mut(r);
  try {
    assertTvetCompetencyRuleValid(r);
  } catch (e) {
    expect(e).toBeInstanceOf(DomainException);
    const body = JSON.stringify((e as DomainException).getResponse());
    expect(body).toContain(ErrorCode.COMPETENCY_RULE_INVALID);
    return body;
  }
  throw new Error('expected refusal');
}

describe('assertTvetCompetencyRuleValid refusals', () => {
  it('accepts a consistent rule', () => {
    expect(() => assertTvetCompetencyRuleValid(valid())).not.toThrow();
  });
  it('refuses empty competent vocabulary', () => {
    expect(refusal((r) => (r.vocabulary.competent = []))).toContain(
      'vocabulary.competent',
    );
  });
  it('refuses empty not-yet-competent vocabulary', () => {
    expect(refusal((r) => (r.vocabulary.notYetCompetent = []))).toContain(
      'vocabulary.notYetCompetent',
    );
  });
  it('refuses overlapping vocabulary', () => {
    expect(refusal((r) => (r.vocabulary.notYetCompetent = ['C']))).toContain(
      'overlap',
    );
  });
  it('refuses duplicate or empty components', () => {
    expect(refusal((r) => (r.components = []))).toContain('unique');
    expect(
      refusal((r) => r.components.push({ key: 'a', evidenceForms: [] })),
    ).toContain('unique');
  });
  it('refuses an empty composition and unknown composed keys', () => {
    expect(
      refusal((r) => (r.composition = { kind: 'all', components: [] })),
    ).toContain('empty');
    expect(
      refusal((r) => (r.composition = { kind: 'any', components: ['zz'] })),
    ).toContain('unknown zz');
  });
  it('refuses at_least n out of range', () => {
    expect(
      refusal(
        (r) => (r.composition = { kind: 'at_least', n: 0, components: ['a'] }),
      ),
    ).toContain('n out of range');
    expect(
      refusal(
        (r) =>
          (r.composition = { kind: 'at_least', n: 3, components: ['a', 'b'] }),
      ),
    ).toContain('n out of range');
    expect(
      refusal(
        (r) =>
          (r.composition = {
            kind: 'at_least',
            n: 1.5,
            components: ['a', 'b'],
          }),
      ),
    ).toContain('n out of range');
  });
  it('refuses a bad attempt interval but allows null and valid values', () => {
    const policy = (minIntervalDays: number | null) => ({
      maxAttempts: 3,
      windowDays: null,
      minIntervalDays,
      costRequired: false,
      safetyPreconditions: [],
      appealRoute: 'x',
      remedialSupport: null,
    });
    expect(refusal((r) => (r.attemptPolicy = policy(-1)))).toContain(
      'minIntervalDays',
    );
    expect(refusal((r) => (r.attemptPolicy = policy(1.2)))).toContain(
      'minIntervalDays',
    );
    const ok = valid();
    ok.attemptPolicy = policy(null);
    expect(() => assertTvetCompetencyRuleValid(ok)).not.toThrow();
    ok.attemptPolicy = policy(0);
    expect(() => assertTvetCompetencyRuleValid(ok)).not.toThrow();
  });
  it('refuses an accommodation naming an unknown component', () => {
    expect(
      refusal((r) =>
        r.accommodations.push({
          key: 'acc1',
          componentKey: 'nope',
          evidenceForm: 'oral',
        }),
      ),
    ).toContain('accommodation acc1');
  });
});
