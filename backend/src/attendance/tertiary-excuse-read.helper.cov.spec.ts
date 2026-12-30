import { ErrorCode } from '../common/errors/error-codes';
import { assertExcuseDecisionWithinRule } from './tertiary-excuse-read.helper';

describe('assertExcuseDecisionWithinRule', () => {
  it('requires a denominator effect the policy lists', () => {
    expect(() =>
      assertExcuseDecisionWithinRule(
        { outcome: 'APPROVED' } as never,
        {
          ruleVersionId: 'r',
          reasonCategories: [],
          denominatorEffects: ['EXCLUDED'],
          minimumEvidenceRequired: false,
        },
        null,
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.VALIDATION_FIELD_INVALID }),
    );
  });
});
