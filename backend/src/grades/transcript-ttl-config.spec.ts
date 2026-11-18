import {
  requiredTranscriptTtlMs,
  TRANSCRIPT_RETENTION_ENV,
  TRANSCRIPT_RETRIEVAL_TTL_ENV,
} from './transcript-ttl-config.helper';

/**
 * FR-018 / FR-019 (BP-BLUEPRINT-0588-001): the retention window and the retrieval
 * capability lifetime have no default. A value is used only when it is configured as a
 * positive integer of milliseconds; anything else refuses with a typed code.
 */
describe('FR-018 FR-019 transcript retention and capability lifetime have no default', () => {
  const refusal = (fn: () => unknown) => {
    try {
      fn();
    } catch (error) {
      return (error as { getResponse(): unknown }).getResponse();
    }
    throw new Error('expected a refusal');
  };

  it('FR-018 returns the configured retention window in milliseconds', () => {
    expect(
      requiredTranscriptTtlMs(TRANSCRIPT_RETENTION_ENV, {
        [TRANSCRIPT_RETENTION_ENV]: '1209600000',
      }),
    ).toBe(1209600000);
  });

  it('FR-018 refuses an unset retention window with a typed code and assumes no value', () => {
    expect(
      refusal(() => requiredTranscriptTtlMs(TRANSCRIPT_RETENTION_ENV, {})),
    ).toMatchObject({
      code: 'TRANSCRIPT.TTL.NOT_CONFIGURED',
    });
  });

  it.each(['', '   ', '0', '-5', '1.5', '12abc', '9007199254740993'])(
    'FR-019 refuses a malformed capability lifetime %j with TRANSCRIPT.TTL.NOT_CONFIGURED',
    (value) => {
      expect(
        refusal(() =>
          requiredTranscriptTtlMs(TRANSCRIPT_RETRIEVAL_TTL_ENV, {
            [TRANSCRIPT_RETRIEVAL_TTL_ENV]: value,
          }),
        ),
      ).toMatchObject({ code: 'TRANSCRIPT.TTL.NOT_CONFIGURED' });
    },
  );

  it('FR-019 accepts a configured capability lifetime with surrounding spaces', () => {
    expect(
      requiredTranscriptTtlMs(TRANSCRIPT_RETRIEVAL_TTL_ENV, {
        [TRANSCRIPT_RETRIEVAL_TTL_ENV]: ' 300000 ',
      }),
    ).toBe(300000);
  });
});
