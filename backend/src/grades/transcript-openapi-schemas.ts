import type { OpenAPIObject } from '@nestjs/swagger';

/**
 * Named component for the literal 'N/A' arm of
 * TranscriptMinimizedTermResponseDto.year. An inline enum inside a oneOf has
 * no generated Dart class (dart-dio emits an undefined OneOf1Enum), so the arm
 * is published as a named enum schema; the wire value is unchanged.
 */
export const TRANSCRIPT_TERM_YEAR_NA_SCHEMA = 'TranscriptTermYearNotApplicable';

export function applyTranscriptSchemas(document: OpenAPIObject): OpenAPIObject {
  document.components ??= {};
  document.components.schemas ??= {};
  document.components.schemas[TRANSCRIPT_TERM_YEAR_NA_SCHEMA] = {
    type: 'string',
    description:
      'The term has no start date (TranscriptMinimizedTermResponseDto.year).',
    enum: ['N/A'],
  };
  return document;
}
