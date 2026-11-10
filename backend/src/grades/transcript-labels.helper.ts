/**
 * FR-014 / US-90.8 (BP-BLUEPRINT-0586-001): transcript SCOPE (interim | final)
 * and AUTHENTICITY (official | unofficial) are independent labels.
 *   - interim states the exact as-of boundary;
 *   - final is permitted only when the issuer completeness rule is satisfied;
 *   - pending, appealed and deliberately omitted results are listed;
 *   - an unofficial transcript never carries an issuer seal or issuance reference;
 *   - an official transcript requires an issuance reference (no scanned seal).
 * Completeness never supplies authenticity and a seal never implies finality.
 */

export type TranscriptScope = 'interim' | 'final';
export type TranscriptAuthenticity = 'official' | 'unofficial';
export type ResultState = 'released' | 'pending' | 'appealed' | 'omitted';

export type TranscriptLabelErrorCode =
  | 'TRANSCRIPT.SCOPE.FINAL_NOT_PERMITTED'
  | 'TRANSCRIPT.SCOPE.AS_OF_REQUIRED'
  | 'TRANSCRIPT.AUTHENTICITY.SEAL_ON_UNOFFICIAL'
  | 'TRANSCRIPT.AUTHENTICITY.ISSUANCE_REQUIRED';

export class TranscriptLabelError extends Error {
  constructor(
    readonly code: TranscriptLabelErrorCode,
    message: string,
  ) {
    super(`${code}: ${message}`);
  }
}

export interface IssuanceReference {
  issuance_id: string;
  key_id: string;
}

export interface TranscriptLabelInput {
  scope: TranscriptScope;
  authenticity: TranscriptAuthenticity;
  as_of: string | null;
  completeness_rule_satisfied: boolean;
  results: ReadonlyArray<{ course_code: string; state: ResultState }>;
  issuance?: IssuanceReference | null;
}

export interface TranscriptLabels {
  scope: TranscriptScope;
  authenticity: TranscriptAuthenticity;
  as_of: string | null;
  pending_results: string[];
  appealed_results: string[];
  omitted_results: string[];
  issuance_reference: IssuanceReference | null;
}

const byState = (
  results: TranscriptLabelInput['results'],
  state: ResultState,
): string[] =>
  results
    .filter((result) => result.state === state)
    .map((result) => result.course_code)
    .sort();

/** Label a transcript; refuses any scope/authenticity combination the rules forbid. */
export function labelTranscript(input: TranscriptLabelInput): TranscriptLabels {
  if (input.scope === 'final' && !input.completeness_rule_satisfied) {
    throw new TranscriptLabelError(
      'TRANSCRIPT.SCOPE.FINAL_NOT_PERMITTED',
      'final requires the issuer completeness rule to be satisfied',
    );
  }
  if (input.scope === 'interim' && !input.as_of) {
    throw new TranscriptLabelError(
      'TRANSCRIPT.SCOPE.AS_OF_REQUIRED',
      'an interim transcript must state its as-of boundary',
    );
  }
  if (input.authenticity === 'unofficial' && input.issuance) {
    throw new TranscriptLabelError(
      'TRANSCRIPT.AUTHENTICITY.SEAL_ON_UNOFFICIAL',
      'an unofficial transcript never carries an issuance reference or seal',
    );
  }
  if (input.authenticity === 'official' && !input.issuance) {
    throw new TranscriptLabelError(
      'TRANSCRIPT.AUTHENTICITY.ISSUANCE_REQUIRED',
      'an official transcript requires an issuance reference',
    );
  }
  return {
    scope: input.scope,
    authenticity: input.authenticity,
    as_of: input.as_of,
    pending_results: byState(input.results, 'pending'),
    appealed_results: byState(input.results, 'appealed'),
    omitted_results: byState(input.results, 'omitted'),
    issuance_reference:
      input.authenticity === 'official' ? (input.issuance ?? null) : null,
  };
}
