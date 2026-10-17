import { ServiceUnavailableException } from '@nestjs/common';
import { parseHomeworkResponse } from './ai-homework.helper';

describe('parseHomeworkResponse', () => {
  const payload = {
    title: 't',
    instructions: 'i',
    questions: [],
    totalPoints: 0,
  };

  it('parses schema-valid JSON on a normal stop', () => {
    expect(parseHomeworkResponse('end_turn', JSON.stringify(payload))).toEqual(
      payload,
    );
  });

  it('rejects a refusal before parsing, even when the text is valid JSON', () => {
    expect(() =>
      parseHomeworkResponse('refusal', JSON.stringify(payload)),
    ).toThrow('The AI provider declined to generate this homework.');
  });

  it('rejects a max_tokens cut-off before parsing, even when the text is valid JSON', () => {
    expect(() =>
      parseHomeworkResponse('max_tokens', JSON.stringify(payload)),
    ).toThrow('The AI provider returned an unparseable homework response.');
  });

  it('rejects unparseable text on a normal stop', () => {
    expect(() => parseHomeworkResponse('end_turn', 'not json')).toThrow(
      ServiceUnavailableException,
    );
  });
});
