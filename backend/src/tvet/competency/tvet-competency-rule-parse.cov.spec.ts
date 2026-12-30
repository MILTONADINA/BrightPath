import { ErrorCode } from '../../common/errors/error-codes';
import { assertTvetCompetencyRuleValid } from './tvet-competency-rule';
import { parseTvetCompetencyRule } from './tvet-competency-rule-parse';

jest.mock('./tvet-competency-rule', () => ({
  assertTvetCompetencyRuleValid: jest.fn(),
}));

const assertValid = assertTvetCompetencyRuleValid as jest.Mock;

function base(over: Record<string, unknown> = {}) {
  return {
    vocabulary: { competent: ['pass'], notYetCompetent: ['retry'] },
    composition: { kind: 'all', components: ['u1'] },
    components: [{ key: 'u1', evidenceForms: ['written'] }],
    accommodations: [],
    assessorAuthority: {
      requireQualification: true,
      requireIndependence: false,
      requireSecondAssessor: false,
    },
    attemptPolicy: null,
    awardRule: null,
    ...over,
  };
}

describe('parseTvetCompetencyRule', () => {
  beforeEach(() => assertValid.mockReset());

  it('refuses a non-object, a bad kind, and a missing list', () => {
    expect(() => parseTvetCompetencyRule('r1', 1, null)).toThrow(
      expect.objectContaining({ code: ErrorCode.COMPETENCY_RULE_INVALID }),
    );
    expect(() =>
      parseTvetCompetencyRule(
        'r1',
        1,
        base({ composition: { kind: 'maybe', components: ['u1'] } }),
      ),
    ).toThrow();
    expect(() =>
      parseTvetCompetencyRule('r1', 1, base({ components: 'u1' })),
    ).toThrow();
    expect(() =>
      parseTvetCompetencyRule(
        'r1',
        1,
        base({ vocabulary: { competent: [1], notYetCompetent: ['retry'] } }),
      ),
    ).toThrow();
  });

  it('parses all, any, and at_least, including a null interval', () => {
    const all = parseTvetCompetencyRule('r1', 2, base());
    expect(all.composition).toEqual({ kind: 'all', components: ['u1'] });
    const any = parseTvetCompetencyRule(
      'r1',
      2,
      base({ composition: { kind: 'any', components: ['u1'] } }),
    );
    expect(any.composition.kind).toBe('any');
    const least = parseTvetCompetencyRule(
      'r1',
      2,
      base({
        composition: { kind: 'at_least', n: 1, components: ['u1'] },
        attemptPolicy: {
          maxAttempts: 2,
          windowDays: null,
          minIntervalDays: null,
          costRequired: false,
          safetyPreconditions: [],
          appealRoute: 'desk',
          remedialSupport: null,
        },
        awardRule: { requiredUnitKeys: ['u1'] },
        accommodations: [
          { key: 'alt', componentKey: 'u1', evidenceForm: 'oral' },
        ],
      }),
    );
    expect(least.composition).toEqual({
      kind: 'at_least',
      n: 1,
      components: ['u1'],
    });
    expect(least.attemptPolicy?.windowDays).toBeNull();
    expect(least.awardRule?.requiredUnitKeys).toEqual(['u1']);
    expect(assertValid).toHaveBeenCalled();
  });

  it('refuses a zero max attempt after the rule is built', () => {
    expect(() =>
      parseTvetCompetencyRule(
        'r1',
        1,
        base({
          attemptPolicy: {
            maxAttempts: 0,
            windowDays: 1,
            minIntervalDays: 1,
            costRequired: true,
            safetyPreconditions: ['ppe'],
            appealRoute: 'desk',
            remedialSupport: 'tutor',
          },
        }),
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.COMPETENCY_RULE_INVALID }),
    );
  });
});
