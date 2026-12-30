import {
  parseClientCapturedAt,
  validateLmsDraftPayload,
  validateLmsSubmissionPayload,
} from './lms-submission-payload.helper';

const textPolicy = { submission_format: 'text_entry', text_max_chars: 20 };
const linkPolicy = { submission_format: 'external_link' };
const filePolicy = { submission_format: 'file_upload' };

describe('lms submission payload', () => {
  it('accepts one matching value and refuses empty, competing, and wrong types', () => {
    expect(validateLmsDraftPayload({}, textPolicy as never)).toBeNull();
    expect(() =>
      validateLmsSubmissionPayload({}, textPolicy as never),
    ).toThrow();
    expect(() =>
      validateLmsDraftPayload(
        { text: 'hi', link: 'https://example.com' },
        textPolicy as never,
      ),
    ).toThrow();
    expect(() =>
      validateLmsDraftPayload(
        { link: 'https://example.com' },
        textPolicy as never,
      ),
    ).toThrow();
    expect(
      validateLmsDraftPayload({ text: 'hello' }, textPolicy as never),
    ).toEqual({
      payload_type: 'text',
      text_content: 'hello',
    });
    expect(() =>
      validateLmsDraftPayload({ text: '   ' }, textPolicy as never),
    ).toThrow();
    expect(() =>
      validateLmsDraftPayload({ text: 'x'.repeat(21) }, textPolicy as never),
    ).toThrow();
    expect(() =>
      validateLmsDraftPayload({ text: '<b>x</b>' }, textPolicy as never),
    ).toThrow();
    expect(
      validateLmsSubmissionPayload(
        { link: 'https://example.com/a' },
        linkPolicy as never,
      ),
    ).toMatchObject({
      payload_type: 'link',
    });
    expect(() =>
      validateLmsDraftPayload(
        { link: 'http://example.com' },
        linkPolicy as never,
      ),
    ).toThrow();
    expect(() =>
      validateLmsDraftPayload({ link: 'notaurl' }, linkPolicy as never),
    ).toThrow();
    const fileId = '11111111-1111-4111-8111-111111111111';
    expect(
      validateLmsDraftPayload({ file_id: fileId }, filePolicy as never),
    ).toEqual({
      payload_type: 'file',
      file_id: fileId,
    });
    expect(() =>
      validateLmsDraftPayload({ file_id: 'nope' }, filePolicy as never),
    ).toThrow();
  });

  it('parses an ISO capture instant and refuses anything else', () => {
    expect(parseClientCapturedAt(undefined)).toBeNull();
    expect(parseClientCapturedAt(null)).toBeNull();
    expect(parseClientCapturedAt('2026-01-02T03:04:05Z')?.toISOString()).toBe(
      '2026-01-02T03:04:05.000Z',
    );
    expect(() => parseClientCapturedAt(1)).toThrow();
    expect(() => parseClientCapturedAt('yesterday')).toThrow();
  });
});
