/**
 * FR-011 / US-90.6 (BP-BLUEPRINT-0584-001): a transcript document contains only
 * the fields the APPROVED issuer schema allows. An issuer's request may ask for
 * more (including sensitive learner fields); those fields are omitted from the
 * document while the database record keeps them. Minimization never mutates
 * the source record.
 *
 * Fields come from a closed catalogue. An approved schema that names a field
 * outside the catalogue is refused, so an approved schema cannot widen the
 * document through an unknown key. No schema means no official transcript.
 */

/** Closed catalogue of fields a transcript document may ever carry. */
export const TRANSCRIPT_FIELD_CATALOGUE = [
  'learner_name',
  'student_number',
  'programme_name',
  'courses',
  'credits_earned',
  'cumulative_gpa',
  'completion_status',
  'issue_date',
] as const;

export type TranscriptField = (typeof TRANSCRIPT_FIELD_CATALOGUE)[number];

export interface ApprovedIssuerSchema {
  issuer_id: string;
  schema_version: number;
  allowed_fields: readonly string[];
}

export type TranscriptMinimizationErrorCode =
  'TRANSCRIPT.ISSUER.NOT_CONFIGURED' | 'TRANSCRIPT.SCHEMA.INVALID';

export class TranscriptMinimizationError extends Error {
  constructor(
    readonly code: TranscriptMinimizationErrorCode,
    message: string,
  ) {
    super(`${code}: ${message}`);
  }
}

export interface MinimizedTranscript {
  document: Partial<Record<TranscriptField, unknown>>;
  /** Names only, for audit: the requested fields the approved schema did not allow. */
  omitted_fields: string[];
}

const CATALOGUE = new Set<string>(TRANSCRIPT_FIELD_CATALOGUE);

/** Refuse an approved schema that is missing or names an uncatalogued field. */
export function assertApprovedIssuerSchema(
  schema: ApprovedIssuerSchema | null | undefined,
): ApprovedIssuerSchema {
  if (!schema) {
    throw new TranscriptMinimizationError(
      'TRANSCRIPT.ISSUER.NOT_CONFIGURED',
      'no approved issuer schema is configured',
    );
  }
  const unknown = schema.allowed_fields.filter(
    (field) => !CATALOGUE.has(field),
  );
  if (unknown.length > 0) {
    throw new TranscriptMinimizationError(
      'TRANSCRIPT.SCHEMA.INVALID',
      `schema names uncatalogued fields: ${unknown.join(', ')}`,
    );
  }
  return schema;
}

/**
 * Build the transcript document: only fields that are both requested and
 * approved, taken from the source. Everything else is omitted and named.
 */
export function minimizeTranscriptDocument(input: {
  source: Record<string, unknown>;
  approvedSchema: ApprovedIssuerSchema | null | undefined;
  requestedFields: readonly string[];
}): MinimizedTranscript {
  const schema = assertApprovedIssuerSchema(input.approvedSchema);
  const approved = new Set(schema.allowed_fields);
  const document: Partial<Record<TranscriptField, unknown>> = {};
  const omitted: string[] = [];
  for (const field of new Set(input.requestedFields)) {
    if (approved.has(field) && CATALOGUE.has(field)) {
      if (field in input.source) {
        document[field as TranscriptField] = input.source[field];
      }
    } else {
      omitted.push(field);
    }
  }
  return { document, omitted_fields: omitted.sort() };
}
