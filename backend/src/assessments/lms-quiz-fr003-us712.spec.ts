import { Logger } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  validateAccessibility,
  validateQuestionPayload,
} from './lms-quiz-question-schema.helper';
import {
  validateAnswerResponse,
  validateKeyPayload,
} from './lms-quiz-key-answer-schema.helper';
import {
  formatExactDecimal,
  parseExactDecimal,
  sumExactDecimals,
} from './lms-quiz-exact-decimal.helper';
import { assertQuestionAuthorable } from './lms-quiz-question-guard';
import type { LmsQuizQuestionCreateDto } from './dto/lms-quiz-model.dto';

const MC = {
  options: [
    { id: 'a', text: 'Alpha' },
    { id: 'b', text: 'Beta' },
  ],
};
const MATCH = {
  left: [
    { id: 'l1', text: 'Kenya' },
    { id: 'l2', text: 'Ghana' },
  ],
  right: [
    { id: 'r1', text: 'Nairobi' },
    { id: 'r2', text: 'Accra' },
  ],
};
const FILL = {
  template: 'The capital is {{b1}} and {{b2}}.',
  blanks: [{ id: 'b1' }, { id: 'b2' }],
};

describe('FR-003 typed question schemas', () => {
  it('FR-003: each type accepts exactly its own payload', () => {
    expect(validateQuestionPayload('MULTIPLE_CHOICE', 'Q', MC)).toEqual({
      ok: true,
    });
    expect(validateQuestionPayload('TRUE_FALSE', 'Q', {})).toEqual({
      ok: true,
    });
    expect(
      validateQuestionPayload('SHORT_ANSWER', 'Q', { max_length: 100 }),
    ).toEqual({ ok: true });
    expect(validateQuestionPayload('ESSAY', 'Q', { max_length: 5000 })).toEqual(
      { ok: true },
    );
    expect(validateQuestionPayload('MATCHING', 'Q', MATCH)).toEqual({
      ok: true,
    });
    expect(validateQuestionPayload('FILL_IN_THE_BLANK', 'Q', FILL)).toEqual({
      ok: true,
    });
  });

  it('FR-003: type confusion, missing and conflicting parts are refused with the failing path', () => {
    expect(
      validateQuestionPayload('TRUE_FALSE', 'Q', {
        options: [
          { id: 'a', text: 'T' },
          { id: 'b', text: 'F' },
          { id: 'c', text: 'X' },
        ],
      }),
    ).toMatchObject({
      ok: false,
      path: 'payload.options',
      reason: 'TYPE_CONFUSION',
    });
    expect(
      validateQuestionPayload('MULTIPLE_CHOICE', 'Q', {
        options: [
          { id: 'a', text: 'A' },
          { id: 'b', text: 'a' },
        ],
      }),
    ).toMatchObject({
      ok: false,
      path: 'payload.options[1].text',
      reason: 'DUPLICATE',
    });
    expect(
      validateQuestionPayload('MULTIPLE_CHOICE', 'Q', {
        options: [
          { id: 'a', text: 'A' },
          { id: 'b', text: ' ' },
        ],
      }),
    ).toMatchObject({
      ok: false,
      path: 'payload.options[1].text',
      reason: 'EMPTY',
    });
    expect(
      validateQuestionPayload('MATCHING', 'Q', {
        ...MATCH,
        right: [{ id: 'r1', text: 'Nairobi' }],
      }),
    ).toMatchObject({ ok: false, reason: 'COUNT_OUT_OF_RANGE' });
    expect(
      validateQuestionPayload('MATCHING', 'Q', {
        left: MATCH.left,
        right: [...MATCH.right, { id: 'r3', text: 'Lagos' }],
      }),
    ).toMatchObject({ ok: false, reason: 'UNEQUAL_SIDES' });
    expect(
      validateQuestionPayload('FILL_IN_THE_BLANK', 'Q', {
        template: 'Only {{b1}}',
        blanks: FILL.blanks,
      }),
    ).toMatchObject({
      ok: false,
      path: 'payload.template',
      reason: 'BLANK_MISMATCH',
    });
    expect(
      validateQuestionPayload('ESSAY', '', { max_length: 10 }),
    ).toMatchObject({ ok: false, path: 'prompt' });
    expect(validateQuestionPayload('HOTSPOT', 'Q', {})).toMatchObject({
      ok: false,
      reason: 'UNKNOWN_TYPE',
    });
  });

  it('FR-003: key references must resolve and an essay takes a rubric, never an auto key', () => {
    expect(
      validateKeyPayload(
        'MULTIPLE_CHOICE',
        MC,
        { correct_option_ids: ['a'] },
        null,
      ),
    ).toEqual({ ok: true });
    expect(
      validateKeyPayload(
        'MULTIPLE_CHOICE',
        MC,
        { correct_option_ids: ['a', 'b'] },
        null,
      ),
    ).toMatchObject({ ok: false, reason: 'CONFLICTING_KEY' });
    expect(
      validateKeyPayload(
        'ESSAY',
        { max_length: 10 },
        { accepted: ['x'] },
        'rubric/v1',
      ),
    ).toMatchObject({ ok: false, reason: 'ESSAY_AUTO_KEY' });
    expect(
      validateKeyPayload('ESSAY', { max_length: 10 }, undefined, 'rubric/v1'),
    ).toEqual({ ok: true });
    expect(
      validateKeyPayload(
        'MATCHING',
        MATCH,
        {
          pairs: [
            { left_id: 'l1', right_id: 'r1' },
            { left_id: 'l2', right_id: 'r1' },
          ],
        },
        null,
      ),
    ).toMatchObject({ ok: false, reason: 'DUPLICATE' });
    expect(
      validateKeyPayload(
        'FILL_IN_THE_BLANK',
        FILL,
        { blanks: { b1: ['Nairobi'] } },
        null,
      ),
    ).toMatchObject({
      ok: false,
      path: 'key_payload.blanks.b2',
      reason: 'MISSING',
    });
    expect(
      validateKeyPayload('TRUE_FALSE', {}, { correct: true }, null),
    ).toEqual({ ok: true });
  });

  it('FR-003: answers are checked against the question type and size bound', () => {
    expect(
      validateAnswerResponse('MULTIPLE_CHOICE', MC, { option_ids: ['a'] }),
    ).toEqual({ ok: true });
    expect(
      validateAnswerResponse('MULTIPLE_CHOICE', MC, { option_ids: ['z'] }),
    ).toMatchObject({ ok: false });
    expect(
      validateAnswerResponse(
        'SHORT_ANSWER',
        { max_length: 3 },
        { text: 'abcd' },
      ),
    ).toMatchObject({ reason: 'TOO_LONG' });
    expect(
      validateAnswerResponse('TRUE_FALSE', {}, { value: 'yes' }),
    ).toMatchObject({ ok: false });
    expect(
      validateAnswerResponse(
        'ESSAY',
        { max_length: 65536 },
        { text: 'x'.repeat(70000) },
      ),
    ).toMatchObject({ reason: 'TOO_LARGE' });
  });
});

describe('US-71.2 exact points and accessible, semantics-preserving variants', () => {
  it('US-71.2: exact decimal arithmetic reconciles fractions without floating point', () => {
    expect(sumExactDecimals(['0.5', '0.25', '0.25'])).toBe(
      parseExactDecimal('1'),
    );
    expect(sumExactDecimals(['0.1', '0.2'])).toBe(parseExactDecimal('0.3'));
    expect(sumExactDecimals(['5.5', '4.51'])).not.toBe(parseExactDecimal('10'));
    expect(parseExactDecimal('1e3')).toBeNull();
    expect(parseExactDecimal('-1')).toBeNull();
    expect(parseExactDecimal('0.12345')).toBeNull();
    expect(formatExactDecimal(parseExactDecimal('10.0100') as bigint)).toBe(
      '10.01',
    );
  });

  it('US-71.2: a text alternative is required and localized variants keep the same ids', () => {
    expect(validateAccessibility('MULTIPLE_CHOICE', MC, {})).toMatchObject({
      ok: false,
      path: 'accessibility.text_alternative',
    });
    expect(
      validateAccessibility('MULTIPLE_CHOICE', MC, {
        text_alternative: 'Choose one',
        locales: {
          sw: {
            prompt: 'Chagua',
            payload: {
              options: [
                { id: 'a', text: 'Alfa' },
                { id: 'b', text: 'Beta' },
              ],
            },
          },
        },
      }),
    ).toEqual({ ok: true });
    expect(
      validateAccessibility('MULTIPLE_CHOICE', MC, {
        text_alternative: 'Choose one',
        locales: {
          sw: {
            prompt: 'Chagua',
            payload: {
              options: [
                { id: 'a', text: 'Alfa' },
                { id: 'c', text: 'Gamma' },
              ],
            },
          },
        },
      }),
    ).toMatchObject({ ok: false, reason: 'SEMANTICS_DIFFER' });
  });

  it('US-71.2: the question guard refuses zero points, type confusion and a total above the maximum', async () => {
    const tx = {
      lms_quiz_policy_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ max_score: '10.0000', score_precision: 2 }),
      },
    };
    const scope = { tenantId: 't', organizationId: 'o', userId: 'u' };
    const logger = new Logger('test');
    jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    const base = {
      intent_id: 'i',
      question_type: 'MULTIPLE_CHOICE',
      prompt: 'Q',
      payload: MC,
      accessibility: { text_alternative: 'Q' },
      points: '5.5',
    } as LmsQuizQuestionCreateDto;
    const existing = [{ points: '4.25' }];
    await expect(
      assertQuestionAuthorable(
        tx as never,
        scope,
        'quiz',
        base,
        existing,
        logger,
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertQuestionAuthorable(
        tx as never,
        scope,
        'quiz',
        { ...base, points: '5.76' },
        existing,
        logger,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.QUESTION_POINTS_MISMATCH });
    await expect(
      assertQuestionAuthorable(
        tx as never,
        scope,
        'quiz',
        { ...base, points: '0' },
        existing,
        logger,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.QUESTION_SCHEMA_INVALID });
    await expect(
      assertQuestionAuthorable(
        tx as never,
        scope,
        'quiz',
        { ...base, question_type: 'MATCHING' },
        existing,
        logger,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.QUESTION_SCHEMA_INVALID });
    expect(JSON.stringify((logger.warn as jest.Mock).mock.calls)).not.toContain(
      'Alpha',
    );
  });
});
