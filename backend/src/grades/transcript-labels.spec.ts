import {
  labelTranscript,
  TranscriptLabelError,
  type TranscriptLabelInput,
} from './transcript-labels.helper';

/**
 * FR-014 / US-90.8 (BP-BLUEPRINT-0586-001): scope and authenticity are
 * independent; completeness never implies authenticity, and a seal never
 * implies that every result is final.
 */
describe('FR-014 transcript scope and authenticity labels', () => {
  const results: TranscriptLabelInput['results'] = [
    { course_code: 'MAT101', state: 'released' },
    { course_code: 'PHY102', state: 'pending' },
    { course_code: 'CHM103', state: 'appealed' },
    { course_code: 'BIO104', state: 'omitted' },
  ];
  const issuance = { issuance_id: 'iss-1', key_id: 'key-2026-a' };

  const base = (
    overrides: Partial<TranscriptLabelInput> = {},
  ): TranscriptLabelInput => ({
    scope: 'interim',
    authenticity: 'unofficial',
    as_of: '2026-11-10T00:00:00.000Z',
    completeness_rule_satisfied: false,
    results,
    issuance: null,
    ...overrides,
  });

  const errorOf = (fn: () => unknown): TranscriptLabelError => {
    try {
      fn();
    } catch (error) {
      if (error instanceof TranscriptLabelError) return error;
      throw error;
    }
    throw new Error('expected a TranscriptLabelError');
  };

  it('FR-014 labels every interim/final x official/unofficial combination independently', () => {
    const interimUnofficial = labelTranscript(base());
    const interimOfficial = labelTranscript(
      base({ authenticity: 'official', issuance }),
    );
    const finalUnofficial = labelTranscript(
      base({ scope: 'final', completeness_rule_satisfied: true, as_of: null }),
    );
    const finalOfficial = labelTranscript(
      base({
        scope: 'final',
        authenticity: 'official',
        completeness_rule_satisfied: true,
        as_of: null,
        issuance,
      }),
    );

    expect(
      [interimUnofficial, interimOfficial, finalUnofficial, finalOfficial].map(
        (l) => [l.scope, l.authenticity],
      ),
    ).toEqual([
      ['interim', 'unofficial'],
      ['interim', 'official'],
      ['final', 'unofficial'],
      ['final', 'official'],
    ]);
  });

  it('US-90.8 an unofficial final transcript carries no issuance reference or seal', () => {
    expect(
      errorOf(() =>
        labelTranscript(
          base({
            scope: 'final',
            completeness_rule_satisfied: true,
            as_of: null,
            issuance,
          }),
        ),
      ).code,
    ).toBe('TRANSCRIPT.AUTHENTICITY.SEAL_ON_UNOFFICIAL');
    expect(
      labelTranscript(
        base({
          scope: 'final',
          completeness_rule_satisfied: true,
          as_of: null,
        }),
      ).issuance_reference,
    ).toBeNull();
  });

  it('US-90.8 an official interim transcript states its as-of boundary and pending/appealed results', () => {
    const labels = labelTranscript(
      base({ authenticity: 'official', issuance }),
    );
    expect(labels.as_of).toBe('2026-11-10T00:00:00.000Z');
    expect(labels.pending_results).toEqual(['PHY102']);
    expect(labels.appealed_results).toEqual(['CHM103']);
    expect(labels.omitted_results).toEqual(['BIO104']);
    expect(labels.issuance_reference).toEqual(issuance);
  });

  it('FR-014 refuses a final transcript before the issuer completeness rule is satisfied', () => {
    expect(
      errorOf(() => labelTranscript(base({ scope: 'final', as_of: null })))
        .code,
    ).toBe('TRANSCRIPT.SCOPE.FINAL_NOT_PERMITTED');
  });

  it('FR-014 refuses an interim transcript with no as-of boundary', () => {
    expect(errorOf(() => labelTranscript(base({ as_of: null }))).code).toBe(
      'TRANSCRIPT.SCOPE.AS_OF_REQUIRED',
    );
  });

  it('FR-014 refuses an official transcript without an issuance reference (no scanned seal authority)', () => {
    expect(
      errorOf(() =>
        labelTranscript(base({ authenticity: 'official', issuance: null })),
      ).code,
    ).toBe('TRANSCRIPT.AUTHENTICITY.ISSUANCE_REQUIRED');
  });
});
