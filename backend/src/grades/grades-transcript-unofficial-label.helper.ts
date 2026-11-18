import {
  labelTranscript,
  type TranscriptLabels,
} from './transcript-labels.helper';

/**
 * FR-014 / BR-05 (BP-BLUEPRINT-0586-001), migration step (4): the legacy
 * on-the-fly projection behind GET /grades/transcript/:studentId is NOT an
 * official artifact. It has no issuer, no signature and no issuance record, so
 * it is labelled authenticity `unofficial` and scope `interim` with the exact
 * as-of boundary of the read. It never carries a seal or an issuance reference;
 * official use goes only through signed issuance (FR-015, /transcripts/issuances).
 *
 * The label is produced by the shared labelTranscript rule, so the same
 * independence checks (interim needs as_of; unofficial refuses a seal) apply.
 */

/** Which results the projection contains; everything else is NOT shown. */
export const LEGACY_TRANSCRIPT_INCLUSION_RULE =
  'verified_or_released_results_only' as const;

export interface UnofficialTranscriptLabels {
  scope: 'interim';
  authenticity: 'unofficial';
  /** Exact ISO-8601 instant the source set was read; results after it are not shown. */
  as_of: string;
  issuance_reference: null;
  seal: null;
  inclusion_rule: typeof LEGACY_TRANSCRIPT_INCLUSION_RULE;
  /**
   * Results excluded by the inclusion rule (unverified marks, unreleased or
   * deleted assessments) are omitted. This projection does not enumerate them,
   * so it states the omission instead of an empty list that would read as
   * "nothing pending".
   */
  omissions: {
    enumerated: false;
    statement: string;
  };
  /** Where an official transcript comes from instead. */
  official_route: 'signed_issuance';
}

export const LEGACY_TRANSCRIPT_OMISSION_STATEMENT =
  'Unverified, unreleased, pending or withdrawn results are not shown and are not enumerated; this is not an official transcript.';

/**
 * Keys an official artifact would carry. The legacy projection must never
 * present any of them, so they are removed if a caller ever adds one.
 */
export const OFFICIAL_ARTIFACT_KEYS = [
  'seal',
  'seal_image',
  'signature',
  'issuance',
  'issuance_id',
  'issuance_reference',
  'issuer_id',
  'key_id',
  'key_version',
  'official',
  'verification_url',
] as const;

/** Labels for a legacy projection read at `asOf`. */
export function unofficialInterimLabels(
  asOf: Date,
): UnofficialTranscriptLabels {
  if (Number.isNaN(asOf.getTime())) {
    throw new Error('TRANSCRIPT.SCOPE.AS_OF_REQUIRED: invalid as-of instant');
  }
  const shared: TranscriptLabels = labelTranscript({
    scope: 'interim',
    authenticity: 'unofficial',
    as_of: asOf.toISOString(),
    completeness_rule_satisfied: false,
    results: [],
    issuance: null,
  });
  return {
    scope: 'interim',
    authenticity: 'unofficial',
    as_of: shared.as_of as string,
    issuance_reference: null,
    seal: null,
    inclusion_rule: LEGACY_TRANSCRIPT_INCLUSION_RULE,
    omissions: {
      enumerated: false,
      statement: LEGACY_TRANSCRIPT_OMISSION_STATEMENT,
    },
    official_route: 'signed_issuance',
  };
}

/**
 * Attach the unofficial/interim labels to a legacy projection. The as-of
 * boundary is the projection's own `generatedAt`; any official-artifact key is
 * stripped from the top level so the response can never present a seal.
 */
export function labelLegacyTranscriptProjection<
  T extends { generatedAt: Date },
>(
  projection: T,
): Omit<T, (typeof OFFICIAL_ARTIFACT_KEYS)[number]> & {
  labels: UnofficialTranscriptLabels;
} {
  const stripped: Record<string, unknown> = { ...projection };
  for (const key of OFFICIAL_ARTIFACT_KEYS) delete stripped[key];
  return {
    ...(stripped as Omit<T, (typeof OFFICIAL_ARTIFACT_KEYS)[number]>),
    labels: unofficialInterimLabels(projection.generatedAt),
  };
}
