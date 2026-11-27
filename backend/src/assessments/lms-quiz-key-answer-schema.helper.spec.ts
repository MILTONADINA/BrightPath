import {
  LMS_ANSWER_ESSAY_MAX_BYTES,
  LMS_ANSWER_OTHER_MAX_BYTES,
  validateAnswerResponse,
  validateKeyPayload,
} from './lms-quiz-key-answer-schema.helper';

const bad = (path: string, reason: string) => ({
  ok: false,
  code: 'QUESTION_SCHEMA_INVALID',
  path,
  reason,
});
const OK = { ok: true };
const mc = { options: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] };
const match = {
  left: [{ id: 'l1' }, { id: 'l2' }],
  right: [{ id: 'r1' }, { id: 'r2' }],
};
const fib = { template: 'x {{b1}} y {{b2}}' };

describe('validateKeyPayload', () => {
  const k = (type: never, q: object, key: unknown, rubric?: string | null) =>
    validateKeyPayload(type, q, key, rubric);

  it('essay needs a rubric and never an auto key', () => {
    expect(k('ESSAY' as never, {}, undefined, 'rub')).toEqual(OK);
    expect(k('ESSAY' as never, {}, null, 'rub')).toEqual(OK);
    expect(k('ESSAY' as never, {}, undefined, '  ')).toEqual(
      bad('rubric_ref', 'MISSING'),
    );
    expect(k('ESSAY' as never, {}, undefined, null)).toEqual(
      bad('rubric_ref', 'MISSING'),
    );
    expect(k('ESSAY' as never, {}, {}, 'rub')).toEqual(
      bad('key_payload', 'ESSAY_AUTO_KEY'),
    );
  });

  it('non-essay types need an object key', () => {
    expect(k('TRUE_FALSE' as never, {}, undefined)).toEqual(
      bad('key_payload', 'MISSING'),
    );
    expect(k('TRUE_FALSE' as never, {}, [])).toEqual(
      bad('key_payload', 'MISSING'),
    );
  });

  it('multiple choice', () => {
    expect(
      k('MULTIPLE_CHOICE' as never, mc, { correct_option_ids: ['a'] }),
    ).toEqual(OK);
    expect(
      k(
        'MULTIPLE_CHOICE' as never,
        { ...mc, allow_multiple: true },
        { correct_option_ids: ['a', 'b'] },
      ),
    ).toEqual(OK);
    expect(
      k('MULTIPLE_CHOICE' as never, mc, { correct_option_ids: ['a'], x: 1 }),
    ).toEqual(bad('key_payload.x', 'TYPE_CONFUSION'));
    expect(
      k('MULTIPLE_CHOICE' as never, mc, { correct_option_ids: [] }),
    ).toEqual(bad('key_payload.correct_option_ids', 'COUNT_OUT_OF_RANGE'));
    expect(
      k('MULTIPLE_CHOICE' as never, mc, { correct_option_ids: ['a', ''] }),
    ).toEqual(bad('key_payload.correct_option_ids[1]', 'EMPTY'));
    expect(
      k('MULTIPLE_CHOICE' as never, mc, { correct_option_ids: ['a', 'a'] }),
    ).toEqual(bad('key_payload.correct_option_ids', 'DUPLICATE'));
    expect(
      k('MULTIPLE_CHOICE' as never, mc, { correct_option_ids: ['zz'] }),
    ).toEqual(bad('key_payload.correct_option_ids[0]', 'UNKNOWN_REFERENCE'));
    expect(
      k('MULTIPLE_CHOICE' as never, mc, { correct_option_ids: ['a', 'b'] }),
    ).toEqual(bad('key_payload.correct_option_ids', 'CONFLICTING_KEY'));
    expect(
      k('MULTIPLE_CHOICE' as never, {}, { correct_option_ids: ['a'] }),
    ).toEqual(bad('key_payload.correct_option_ids[0]', 'UNKNOWN_REFERENCE'));
  });

  it('true/false and short answer', () => {
    expect(k('TRUE_FALSE' as never, {}, { correct: false })).toEqual(OK);
    expect(k('TRUE_FALSE' as never, {}, { correct: 'no' })).toEqual(
      bad('key_payload.correct', 'MISSING'),
    );
    expect(k('TRUE_FALSE' as never, {}, { correct: true, x: 1 })).toEqual(
      bad('key_payload.x', 'TYPE_CONFUSION'),
    );
    expect(k('SHORT_ANSWER' as never, {}, { accepted: ['a', 'b'] })).toEqual(
      OK,
    );
    expect(k('SHORT_ANSWER' as never, {}, { accepted: [] })).toEqual(
      bad('key_payload.accepted', 'COUNT_OUT_OF_RANGE'),
    );
    expect(k('SHORT_ANSWER' as never, {}, { accepted: ['a'], x: 1 })).toEqual(
      bad('key_payload.x', 'TYPE_CONFUSION'),
    );
    expect(k('SHORT_ANSWER' as never, {}, { accepted: [1] })).toEqual(
      bad('key_payload.accepted[0]', 'EMPTY'),
    );
    expect(
      k(
        'SHORT_ANSWER' as never,
        {},
        { accepted: Array.from({ length: 51 }, (_, i) => `a${i}`) },
      ),
    ).toEqual(bad('key_payload.accepted', 'COUNT_OUT_OF_RANGE'));
  });

  it('matching pairs must form a bijection', () => {
    const pair = (l: unknown, r: unknown) => ({ left_id: l, right_id: r });
    const ok2 = { pairs: [pair('l1', 'r2'), pair('l2', 'r1')] };
    expect(k('MATCHING' as never, match, ok2)).toEqual(OK);
    expect(
      k('MATCHING' as never, match, { pairs: [pair('l1', 'r1')] }),
    ).toEqual(bad('key_payload.pairs', 'PAIR_COUNT_MISMATCH'));
    expect(k('MATCHING' as never, match, { pairs: 'x' })).toEqual(
      bad('key_payload.pairs', 'PAIR_COUNT_MISMATCH'),
    );
    expect(
      k('MATCHING' as never, match, { pairs: [5, pair('l2', 'r1')] }),
    ).toEqual(bad('key_payload.pairs[0]', 'NOT_AN_OBJECT'));
    expect(
      k('MATCHING' as never, match, {
        pairs: [{ ...pair('l1', 'r1'), z: 1 }, pair('l2', 'r2')],
      }),
    ).toEqual(bad('key_payload.pairs[0].z', 'TYPE_CONFUSION'));
    expect(
      k('MATCHING' as never, match, {
        pairs: [pair('zz', 'r1'), pair('l2', 'r2')],
      }),
    ).toEqual(bad('key_payload.pairs[0].left_id', 'UNKNOWN_REFERENCE'));
    expect(
      k('MATCHING' as never, match, {
        pairs: [pair('l1', 9), pair('l2', 'r2')],
      }),
    ).toEqual(bad('key_payload.pairs[0].right_id', 'UNKNOWN_REFERENCE'));
    expect(
      k('MATCHING' as never, match, {
        pairs: [pair('l1', 'r1'), pair('l1', 'r2')],
      }),
    ).toEqual(bad('key_payload.pairs[1]', 'DUPLICATE'));
    expect(
      k('MATCHING' as never, match, {
        pairs: [pair('l1', 'r1'), pair('l2', 'r1')],
      }),
    ).toEqual(bad('key_payload.pairs[1]', 'DUPLICATE'));
    expect(k('MATCHING' as never, match, { pairs: [], x: 1 })).toEqual(
      bad('key_payload.x', 'TYPE_CONFUSION'),
    );
  });

  it('fill in the blank', () => {
    expect(
      k('FILL_IN_THE_BLANK' as never, fib, {
        blanks: { b1: ['a'], b2: ['b'] },
      }),
    ).toEqual(OK);
    expect(k('FILL_IN_THE_BLANK' as never, fib, { blanks: {}, x: 1 })).toEqual(
      bad('key_payload.x', 'TYPE_CONFUSION'),
    );
    expect(k('FILL_IN_THE_BLANK' as never, fib, { blanks: 1 })).toEqual(
      bad('key_payload.blanks', 'MISSING'),
    );
    expect(
      k('FILL_IN_THE_BLANK' as never, fib, { blanks: { b1: ['a'] } }),
    ).toEqual(bad('key_payload.blanks.b2', 'MISSING'));
    expect(
      k('FILL_IN_THE_BLANK' as never, fib, {
        blanks: { b1: ['a'], b2: ['b'], b3: ['c'] },
      }),
    ).toEqual(bad('key_payload.blanks.b3', 'UNKNOWN_REFERENCE'));
    expect(
      k('FILL_IN_THE_BLANK' as never, fib, { blanks: { b1: ['a'], b2: [] } }),
    ).toEqual(bad('key_payload.blanks.b2', 'COUNT_OUT_OF_RANGE'));
    expect(k('FILL_IN_THE_BLANK' as never, {}, { blanks: {} })).toEqual(OK);
  });

  it('unknown type', () => {
    expect(k('WAT' as never, {}, {})).toEqual(
      bad('question_type', 'UNKNOWN_TYPE'),
    );
  });
});

describe('validateAnswerResponse', () => {
  const r = (type: string, q: object, resp: unknown) =>
    validateAnswerResponse(type as never, q, resp);

  it('rejects non-objects and oversize responses by type', () => {
    expect(r('TRUE_FALSE', {}, 'x')).toEqual(bad('response', 'NOT_AN_OBJECT'));
    expect(r('TRUE_FALSE', {}, [])).toEqual(bad('response', 'NOT_AN_OBJECT'));
    expect(
      r(
        'SHORT_ANSWER',
        { max_length: 99999 },
        { text: 'a'.repeat(LMS_ANSWER_OTHER_MAX_BYTES) },
      ),
    ).toEqual(bad('response', 'TOO_LARGE'));
    expect(
      r(
        'ESSAY',
        { max_length: 65536 },
        { text: 'a'.repeat(LMS_ANSWER_OTHER_MAX_BYTES + 10) },
      ),
    ).toEqual(OK);
    expect(
      r(
        'ESSAY',
        { max_length: 65536 },
        { text: 'a'.repeat(LMS_ANSWER_ESSAY_MAX_BYTES) },
      ),
    ).toEqual(bad('response', 'TOO_LARGE'));
  });

  it('multiple choice', () => {
    expect(r('MULTIPLE_CHOICE', mc, { option_ids: ['a'] })).toEqual(OK);
    expect(
      r(
        'MULTIPLE_CHOICE',
        { ...mc, allow_multiple: true },
        { option_ids: ['a', 'b'] },
      ),
    ).toEqual(OK);
    expect(r('MULTIPLE_CHOICE', mc, { option_ids: ['a'], x: 1 })).toEqual(
      bad('response.x', 'TYPE_CONFUSION'),
    );
    expect(r('MULTIPLE_CHOICE', mc, { option_ids: [] })).toEqual(
      bad('response.option_ids', 'COUNT_OUT_OF_RANGE'),
    );
    expect(r('MULTIPLE_CHOICE', mc, { option_ids: ['zz'] })).toEqual(
      bad('response.option_ids', 'UNKNOWN_REFERENCE'),
    );
    expect(r('MULTIPLE_CHOICE', mc, { option_ids: ['a', 'b'] })).toEqual(
      bad('response.option_ids', 'TOO_MANY'),
    );
  });

  it('true/false', () => {
    expect(r('TRUE_FALSE', {}, { value: true })).toEqual(OK);
    expect(r('TRUE_FALSE', {}, { value: 'true' })).toEqual(
      bad('response.value', 'MISSING'),
    );
    expect(r('TRUE_FALSE', {}, { value: true, x: 1 })).toEqual(
      bad('response.x', 'TYPE_CONFUSION'),
    );
  });

  it('short answer and essay count code points against max_length', () => {
    expect(r('SHORT_ANSWER', { max_length: 2 }, { text: 'ab' })).toEqual(OK);
    expect(r('SHORT_ANSWER', { max_length: 1 }, { text: '😀' })).toEqual(OK);
    expect(r('SHORT_ANSWER', { max_length: 2 }, { text: 'abc' })).toEqual(
      bad('response.text', 'TOO_LONG'),
    );
    expect(r('SHORT_ANSWER', {}, { text: 'a' })).toEqual(
      bad('response.text', 'TOO_LONG'),
    );
    expect(r('ESSAY', { max_length: 5 }, { text: 5 })).toEqual(
      bad('response.text', 'MISSING'),
    );
    expect(r('ESSAY', { max_length: 5 }, { text: 'a', x: 1 })).toEqual(
      bad('response.x', 'TYPE_CONFUSION'),
    );
  });

  it('matching', () => {
    const p = (l: string, rr: string) => ({ left_id: l, right_id: rr });
    expect(r('MATCHING', match, { pairs: [p('l1', 'r1')] })).toEqual(OK);
    expect(r('MATCHING', match, { pairs: 'x' })).toEqual(
      bad('response.pairs', 'MISSING'),
    );
    expect(
      r('MATCHING', match, { pairs: [p('l1', 'r1'), p('l9', 'r1')] }),
    ).toEqual(bad('response.pairs[1]', 'UNKNOWN_REFERENCE'));
    expect(r('MATCHING', match, { pairs: [3] })).toEqual(
      bad('response.pairs[0]', 'UNKNOWN_REFERENCE'),
    );
    expect(r('MATCHING', match, { pairs: [], x: 1 })).toEqual(
      bad('response.x', 'TYPE_CONFUSION'),
    );
  });

  it('fill in the blank', () => {
    expect(r('FILL_IN_THE_BLANK', fib, { blanks: { b1: 'a' } })).toEqual(OK);
    expect(r('FILL_IN_THE_BLANK', fib, { blanks: 'x' })).toEqual(
      bad('response.blanks', 'MISSING'),
    );
    expect(r('FILL_IN_THE_BLANK', fib, { blanks: { zz: 'a' } })).toEqual(
      bad('response.blanks.zz', 'UNKNOWN_REFERENCE'),
    );
    expect(r('FILL_IN_THE_BLANK', fib, { blanks: { b1: 5 } })).toEqual(
      bad('response.blanks.b1', 'UNKNOWN_REFERENCE'),
    );
    expect(r('FILL_IN_THE_BLANK', fib, { blanks: {}, x: 1 })).toEqual(
      bad('response.x', 'TYPE_CONFUSION'),
    );
    expect(r('FILL_IN_THE_BLANK', {}, { blanks: {} })).toEqual(OK);
  });

  it('unknown type', () => {
    expect(r('WAT', {}, {})).toEqual(bad('response_type', 'UNKNOWN_TYPE'));
  });
});
