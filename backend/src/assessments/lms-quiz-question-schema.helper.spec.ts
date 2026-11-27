import {
  templateBlankIds,
  validateAccessibility,
  validateQuestionPayload,
  questionIdentitySets,
  LMS_QUESTION_PAYLOAD_MAX_BYTES,
} from './lms-quiz-question-schema.helper';

const bad = (path: string, reason: string) => ({
  ok: false,
  code: 'QUESTION_SCHEMA_INVALID',
  path,
  reason,
});
const opts = [
  { id: 'a', text: 'A' },
  { id: 'b', text: 'B' },
];

describe('validateQuestionPayload', () => {
  const v = (type: string, payload: unknown, prompt: unknown = 'Q?') =>
    validateQuestionPayload(type, prompt, payload);

  it('rejects unknown type, empty prompt, non-object and oversize payloads', () => {
    expect(v('NOPE', {})).toEqual(bad('question_type', 'UNKNOWN_TYPE'));
    expect(v('TRUE_FALSE', {}, '  ')).toEqual(bad('prompt', 'EMPTY'));
    expect(v('TRUE_FALSE', {}, 5)).toEqual(bad('prompt', 'EMPTY'));
    expect(v('TRUE_FALSE', [])).toEqual(bad('payload', 'NOT_AN_OBJECT'));
    expect(v('TRUE_FALSE', null)).toEqual(bad('payload', 'NOT_AN_OBJECT'));
    expect(
      v('SHORT_ANSWER', {
        max_length: 5,
        x: 'y'.repeat(LMS_QUESTION_PAYLOAD_MAX_BYTES),
      }),
    ).toEqual(bad('payload', 'TOO_LARGE'));
  });

  it('multiple choice', () => {
    expect(v('MULTIPLE_CHOICE', { options: opts })).toEqual({ ok: true });
    expect(
      v('MULTIPLE_CHOICE', { options: opts, allow_multiple: true }),
    ).toEqual({ ok: true });
    expect(v('MULTIPLE_CHOICE', { options: opts, extra: 1 })).toEqual(
      bad('payload.extra', 'TYPE_CONFUSION'),
    );
    expect(
      v('MULTIPLE_CHOICE', { options: opts, allow_multiple: 'y' }),
    ).toEqual(bad('payload.allow_multiple', 'NOT_A_BOOLEAN'));
    expect(v('MULTIPLE_CHOICE', {})).toEqual(bad('payload.options', 'MISSING'));
    expect(v('MULTIPLE_CHOICE', { options: [opts[0]] })).toEqual(
      bad('payload.options', 'COUNT_OUT_OF_RANGE'),
    );
    expect(v('MULTIPLE_CHOICE', { options: [opts[0], 5] })).toEqual(
      bad('payload.options[1]', 'NOT_AN_OBJECT'),
    );
    expect(
      v('MULTIPLE_CHOICE', {
        options: [opts[0], { id: 'b', text: 'B', z: 1 }],
      }),
    ).toEqual(bad('payload.options[1].z', 'TYPE_CONFUSION'));
    expect(
      v('MULTIPLE_CHOICE', { options: [opts[0], { id: ' ', text: 'B' }] }),
    ).toEqual(bad('payload.options[1].id', 'EMPTY'));
    expect(
      v('MULTIPLE_CHOICE', { options: [opts[0], { id: 'b', text: '' }] }),
    ).toEqual(bad('payload.options[1].text', 'EMPTY'));
    expect(
      v('MULTIPLE_CHOICE', { options: [opts[0], { id: 'a', text: 'B' }] }),
    ).toEqual(bad('payload.options[1].id', 'DUPLICATE'));
    expect(
      v('MULTIPLE_CHOICE', { options: [opts[0], { id: 'b', text: ' a ' }] }),
    ).toEqual(bad('payload.options[1].text', 'DUPLICATE'));
  });

  it('true/false carries no payload keys', () => {
    expect(v('TRUE_FALSE', {})).toEqual({ ok: true });
    expect(v('TRUE_FALSE', { options: [] })).toEqual(
      bad('payload.options', 'TYPE_CONFUSION'),
    );
  });

  it('short answer and essay bounds', () => {
    expect(v('SHORT_ANSWER', { max_length: 1000 })).toEqual({ ok: true });
    expect(v('SHORT_ANSWER', { max_length: 1001 })).toEqual(
      bad('payload.max_length', 'OUT_OF_RANGE'),
    );
    expect(v('SHORT_ANSWER', { max_length: 1.5 })).toEqual(
      bad('payload.max_length', 'NOT_AN_INTEGER'),
    );
    expect(v('SHORT_ANSWER', { max_length: '5' })).toEqual(
      bad('payload.max_length', 'NOT_AN_INTEGER'),
    );
    expect(v('SHORT_ANSWER', { max_length: 5, q: 1 })).toEqual(
      bad('payload.q', 'TYPE_CONFUSION'),
    );
    expect(v('ESSAY', { max_length: 65536 })).toEqual({ ok: true });
    expect(v('ESSAY', { max_length: 0 })).toEqual(
      bad('payload.max_length', 'OUT_OF_RANGE'),
    );
    expect(v('ESSAY', { max_length: 5, q: 1 })).toEqual(
      bad('payload.q', 'TYPE_CONFUSION'),
    );
  });

  it('matching', () => {
    const left = [
      { id: 'l1', text: 'one' },
      { id: 'l2', text: 'two' },
    ];
    const right = [
      { id: 'r1', text: 'uno' },
      { id: 'r2', text: 'dos' },
    ];
    expect(v('MATCHING', { left, right })).toEqual({ ok: true });
    expect(v('MATCHING', { left, right, z: 1 })).toEqual(
      bad('payload.z', 'TYPE_CONFUSION'),
    );
    expect(v('MATCHING', { left: [left[0]], right })).toEqual(
      bad('payload.left', 'COUNT_OUT_OF_RANGE'),
    );
    expect(v('MATCHING', { left, right: [right[0]] })).toEqual(
      bad('payload.right', 'COUNT_OUT_OF_RANGE'),
    );
    expect(
      v('MATCHING', { left, right: [...right, { id: 'r3', text: 'tres' }] }),
    ).toEqual(bad('payload.right', 'UNEQUAL_SIDES'));
    expect(
      v('MATCHING', { left, right: [{ id: 'l1', text: 'uno' }, right[1]] }),
    ).toEqual(bad('payload.right[0].id', 'DUPLICATE'));
  });

  it('fill in the blank', () => {
    const base = {
      template: 'a {{x}} b {{y}}',
      blanks: [{ id: 'x' }, { id: 'y' }],
    };
    expect(v('FILL_IN_THE_BLANK', base)).toEqual({ ok: true });
    expect(v('FILL_IN_THE_BLANK', { ...base, q: 1 })).toEqual(
      bad('payload.q', 'TYPE_CONFUSION'),
    );
    expect(v('FILL_IN_THE_BLANK', { ...base, template: ' ' })).toEqual(
      bad('payload.template', 'EMPTY'),
    );
    expect(v('FILL_IN_THE_BLANK', { ...base, blanks: [] })).toEqual(
      bad('payload.blanks', 'COUNT_OUT_OF_RANGE'),
    );
    expect(v('FILL_IN_THE_BLANK', { ...base, blanks: 'x' })).toEqual(
      bad('payload.blanks', 'COUNT_OUT_OF_RANGE'),
    );
    expect(v('FILL_IN_THE_BLANK', { ...base, blanks: ['x'] })).toEqual(
      bad('payload.blanks[0]', 'NOT_AN_OBJECT'),
    );
    expect(
      v('FILL_IN_THE_BLANK', { ...base, blanks: [{ id: 'x', z: 1 }] }),
    ).toEqual(bad('payload.blanks[0].z', 'TYPE_CONFUSION'));
    expect(v('FILL_IN_THE_BLANK', { ...base, blanks: [{ id: '' }] })).toEqual(
      bad('payload.blanks[0].id', 'EMPTY'),
    );
    expect(
      v('FILL_IN_THE_BLANK', { ...base, blanks: [{ id: 'x' }, { id: 'x' }] }),
    ).toEqual(bad('payload.blanks[1].id', 'DUPLICATE'));
    expect(
      v('FILL_IN_THE_BLANK', {
        template: '{{x}} {{x}}',
        blanks: [{ id: 'x' }],
      }),
    ).toEqual(bad('payload.template', 'DUPLICATE_BLANK'));
    expect(
      v('FILL_IN_THE_BLANK', {
        template: '{{x}}',
        blanks: [{ id: 'x' }, { id: 'y' }],
      }),
    ).toEqual(bad('payload.template', 'BLANK_MISMATCH'));
    expect(
      v('FILL_IN_THE_BLANK', { template: '{{z}}', blanks: [{ id: 'x' }] }),
    ).toEqual(bad('payload.template', 'BLANK_MISMATCH'));
  });
});

describe('helpers', () => {
  it('templateBlankIds extracts well formed tokens only', () => {
    expect(templateBlankIds('a {{x}} {{y_1}} {{bad id}} {{}}')).toEqual([
      'x',
      'y_1',
    ]);
  });

  it('questionIdentitySets by type', () => {
    expect(
      questionIdentitySets('MULTIPLE_CHOICE', {
        options: [{ id: 'b' }, { id: 'a' }],
      }),
    ).toEqual({
      options: ['a', 'b'],
    });
    expect(
      questionIdentitySets('MATCHING', {
        left: [{ id: 'l' }],
        right: [{ id: 'r' }],
      }),
    ).toEqual({
      left: ['l'],
      right: ['r'],
    });
    expect(
      questionIdentitySets('FILL_IN_THE_BLANK', { blanks: [{ id: 'x' }] }),
    ).toEqual({ blanks: ['x'] });
    expect(questionIdentitySets('MULTIPLE_CHOICE', {})).toEqual({
      options: [],
    });
    expect(questionIdentitySets('ESSAY', {})).toEqual({});
  });
});

describe('validateAccessibility', () => {
  const payload = { options: opts };
  const va = (acc: unknown) =>
    validateAccessibility('MULTIPLE_CHOICE', payload, acc);
  it('requires an object with a text alternative', () => {
    expect(va(undefined)).toEqual(bad('accessibility', 'MISSING'));
    expect(va({ text_alternative: 'alt', z: 1 })).toEqual(
      bad('accessibility.z', 'TYPE_CONFUSION'),
    );
    expect(va({ text_alternative: '' })).toEqual(
      bad('accessibility.text_alternative', 'EMPTY'),
    );
    expect(va({ text_alternative: 'alt' })).toEqual({ ok: true });
    expect(va({ text_alternative: 'alt', locales: [] })).toEqual(
      bad('accessibility.locales', 'NOT_AN_OBJECT'),
    );
  });
  it('validates locale variants preserve semantics', () => {
    const variant = {
      prompt: 'Q?',
      payload: {
        options: [
          { id: 'a', text: 'Aa' },
          { id: 'b', text: 'Bb' },
        ],
      },
    };
    expect(
      va({ text_alternative: 'x', locales: { 'sw-KE': variant } }),
    ).toEqual({ ok: true });
    expect(
      va({ text_alternative: 'x', locales: { 'BAD LOCALE': variant } }),
    ).toEqual(bad('accessibility.locales.BAD LOCALE', 'INVALID_LOCALE'));
    expect(va({ text_alternative: 'x', locales: { sw: 5 } })).toEqual(
      bad('accessibility.locales.sw', 'NOT_AN_OBJECT'),
    );
    expect(
      va({ text_alternative: 'x', locales: { sw: { ...variant, z: 1 } } }),
    ).toEqual(bad('accessibility.locales.sw.z', 'TYPE_CONFUSION'));
    expect(
      va({
        text_alternative: 'x',
        locales: { sw: { prompt: '', payload: variant.payload } },
      }),
    ).toEqual(bad('accessibility.locales.sw.prompt', 'EMPTY'));
    expect(
      va({
        text_alternative: 'x',
        locales: {
          sw: {
            prompt: 'Q',
            payload: {
              options: [
                { id: 'a', text: 'A' },
                { id: 'c', text: 'C' },
              ],
            },
          },
        },
      }),
    ).toEqual(bad('accessibility.locales.sw.payload', 'SEMANTICS_DIFFER'));
  });
});
