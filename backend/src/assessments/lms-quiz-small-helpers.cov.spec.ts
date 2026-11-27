import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  decimalPlaces,
  parseExactDecimal,
  sumExactDecimals,
} from './lms-quiz-exact-decimal.helper';
import { assertQuestionAuthorable } from './lms-quiz-question-guard';
import {
  DenyAllLmsQuizCapabilityGrants as ModelDeny,
  UnresolvedLmsQuizAuthorityVersions,
} from './lms-quiz-model-ports';
import {
  DenyAllLmsQuizCapabilityGrants,
  UnboundLmsAccommodationSource,
  UnboundLmsAnswerStore,
  UnboundLmsQuizDraftSource,
} from './lms-quiz-journey-ports';

jest.mock('./lms-quiz-question-schema.helper', () => ({
  ...jest.requireActual('./lms-quiz-question-schema.helper'),
  validateQuestionPayload: jest.fn(() => ({ ok: true })),
  validateAccessibility: jest.fn(() => ({ ok: true })),
}));

describe('exact decimal helper', () => {
  it('rejects non-strings and invalid decimals', () => {
    expect(parseExactDecimal(5)).toBeNull();
    expect(parseExactDecimal('1.23456')).toBeNull();
    expect(decimalPlaces('abc')).toBeNull();
    expect(decimalPlaces('1.25')).toBe(2);
    expect(decimalPlaces('7')).toBe(0);
    expect(sumExactDecimals(['1.5', 'x'])).toBeNull();
    expect(sumExactDecimals(['1.5', '2.25'])).toBe(37500n);
  });
});

describe('assertQuestionAuthorable', () => {
  const scope = { tenantId: 't', organizationId: 'o' } as never;
  const warn = jest.fn();
  const logger = { warn } as never;
  const mk = (policy: unknown) => ({
    lms_quiz_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(policy),
    },
  });
  const dto = (points: string) =>
    ({
      question_type: 'single_choice',
      prompt: 'p',
      payload: {},
      accessibility: {},
      points,
    }) as never;
  const reason = async (p: Promise<unknown>) => {
    try {
      await p;
    } catch (e) {
      const r = (e as DomainException).getResponse() as {
        details?: { reason?: string };
        code: string;
      };
      return r;
    }
    return null;
  };

  it('refuses a question set at the per-version bound', async () => {
    const existing = Array.from({ length: 10_000 }, () => ({ points: '1' }));
    const r = await reason(
      assertQuestionAuthorable(
        mk(null) as never,
        scope,
        'q',
        dto('1'),
        existing,
        logger,
      ),
    );
    expect(r).toMatchObject({ code: ErrorCode.QUESTION_SCHEMA_INVALID });
    expect(warn).toHaveBeenCalledWith(
      expect.objectContaining({
        signal: 'question_schema_invalid',
        reason: 'TOO_MANY_QUESTIONS',
      }),
    );
  });

  it('refuses non-exact, zero and over-precise points', async () => {
    expect(
      await reason(
        assertQuestionAuthorable(
          mk(null) as never,
          scope,
          'q',
          dto('abc'),
          [],
          logger,
        ),
      ),
    ).toMatchObject({
      code: ErrorCode.QUESTION_SCHEMA_INVALID,
    });
    expect(warn).toHaveBeenLastCalledWith(
      expect.objectContaining({ reason: 'NOT_EXACT' }),
    );
    await reason(
      assertQuestionAuthorable(
        mk(null) as never,
        scope,
        'q',
        dto('0'),
        [],
        logger,
      ),
    );
    expect(warn).toHaveBeenLastCalledWith(
      expect.objectContaining({ reason: 'ZERO_POINTS_NOT_PERMITTED' }),
    );
    const tx = mk({ max_score: '10', score_precision: 1 });
    await reason(
      assertQuestionAuthorable(
        tx as never,
        scope,
        'q',
        dto('1.25'),
        [],
        logger,
      ),
    );
    expect(warn).toHaveBeenLastCalledWith(
      expect.objectContaining({ reason: 'PRECISION_EXCEEDED' }),
    );
    expect(
      tx.lms_quiz_policy_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 't', organization_id: 'o', quiz_id: 'q' });
  });

  it('accepts with no policy, and refuses a total above the maximum', async () => {
    await expect(
      assertQuestionAuthorable(
        mk(null) as never,
        scope,
        'q',
        dto('2'),
        [],
        logger,
      ),
    ).resolves.toBeUndefined();
    const tx = mk({ max_score: '3', score_precision: 2 });
    await expect(
      assertQuestionAuthorable(
        tx as never,
        scope,
        'q',
        dto('2'),
        [{ points: '1' }],
        logger,
      ),
    ).resolves.toBeUndefined();
    expect(
      await reason(
        assertQuestionAuthorable(
          tx as never,
          scope,
          'q',
          dto('2.5'),
          [{ points: '1' }],
          logger,
        ),
      ),
    ).toMatchObject({
      code: ErrorCode.QUESTION_POINTS_MISMATCH,
    });
  });
});

describe('deny-by-default ports', () => {
  it('model ports grant nothing', async () => {
    expect(await new ModelDeny().grantedOrganizationId()).toBeNull();
    const v = new UnresolvedLmsQuizAuthorityVersions();
    expect(await v.creatorAssignmentVersion()).toBeNull();
    expect(await v.learnerRelationshipVersion()).toBeNull();
  });

  it('journey ports refuse as model-unavailable and hold nothing', async () => {
    expect(await new DenyAllLmsQuizCapabilityGrants().holds()).toBe(false);
    for (const call of [
      () => new UnboundLmsQuizDraftSource().loadDraft(),
      () => new UnboundLmsAnswerStore().save(),
      () => new UnboundLmsAnswerStore().countAcknowledged(),
      () => new UnboundLmsAccommodationSource().currentFor(),
    ]) {
      await expect(call()).rejects.toMatchObject({
        response: expect.objectContaining({
          code: ErrorCode.LMS_QUIZ_MODEL_UNAVAILABLE,
        }),
      });
    }
  });
});
