import { TRANSCRIPT_TERM_YEAR_NA_SCHEMA } from '../transcript-openapi-schemas';
import { ApiProperty, getSchemaPath } from '@nestjs/swagger';
import { TRANSCRIPT_FIELD_CATALOGUE } from '../transcript-minimization.helper';

const KEY_STATES = ['active', 'superseded', 'revoked'] as const;

/**
 * FR-013: wire shape of one transcript_issuer_keys row as returned by
 * registration (public key material and the opaque custody reference).
 */
export class TranscriptIssuerKeyRowResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() issuer_id!: string;
  @ApiProperty() key_version!: number;
  @ApiProperty({ example: 'ed25519' }) algorithm!: string;
  @ApiProperty() public_key_pem!: string;
  @ApiProperty() custody_ref!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ format: 'uuid' }) registered_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/** FR-013: wire shape of one append-only transcript_issuer_key_events row. */
export class TranscriptIssuerKeyEventResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() issuer_id!: string;
  @ApiProperty() key_version!: number;
  @ApiProperty({ enum: ['revoked', 'superseded'] }) event_kind!: string;
  @ApiProperty({ type: Number, nullable: true })
  superseded_by_version!: number | null;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ format: 'uuid' }) actor_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/** One issuer key version with the state in force (no custody reference). */
export class TranscriptIssuerKeyVersionResponseDto {
  @ApiProperty() issuer_id!: string;
  @ApiProperty() key_version!: number;
  @ApiProperty({ example: 'ed25519' }) algorithm!: string;
  @ApiProperty() public_key_pem!: string;
  @ApiProperty({ enum: KEY_STATES }) state!: (typeof KEY_STATES)[number];
}

/** FR-011: wire shape of one transcript_issuer_schemas row. */
export class TranscriptIssuerSchemaRowResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() issuer_id!: string;
  @ApiProperty() schema_version!: number;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ enum: TRANSCRIPT_FIELD_CATALOGUE, isArray: true })
  allowed_fields!: string[];
  @ApiProperty({ format: 'uuid' }) approved_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) approved_at!: Date;
}

/** One subject line of a transcript term. */
export class TranscriptMinimizedSubjectResponseDto {
  @ApiProperty({ type: String, nullable: true, required: false })
  subject?: string | null;
  @ApiProperty({ type: String, nullable: true, required: false })
  code?: string | null;
  @ApiProperty({ description: 'Percentage rounded half-up to 2 places' })
  percentage!: number;
  @ApiProperty() grade!: string;
}

/** One term of the transcript course history. */
export class TranscriptMinimizedTermResponseDto {
  @ApiProperty() termId!: string;
  @ApiProperty() termName!: string;
  @ApiProperty({
    oneOf: [
      { type: 'integer' },
      { $ref: getSchemaPath(TRANSCRIPT_TERM_YEAR_NA_SCHEMA) },
    ],
    description: 'Start year of the term, or N/A when it has no start date',
  })
  year!: number | 'N/A';
  @ApiProperty({ type: [TranscriptMinimizedSubjectResponseDto] })
  subjects!: TranscriptMinimizedSubjectResponseDto[];
  @ApiProperty({ description: 'Term average rounded half-up to 2 places' })
  termAverage!: number;
}

/**
 * The minimized document: only fields the issuer schema approved and the
 * request asked for are present. Typed `unknown` here because the source map
 * is untyped; the schema names each field's real wire shape.
 */
export class TranscriptMinimizedDocumentFieldsResponseDto {
  @ApiProperty({ type: String, required: false }) learner_name?: unknown;
  @ApiProperty({ type: String, required: false }) student_number?: unknown;
  @ApiProperty({ type: [TranscriptMinimizedTermResponseDto], required: false })
  courses?: unknown;
  @ApiProperty({ type: String, format: 'date-time', required: false })
  issue_date?: unknown;
}

/** FR-011: a transcript document minimized to the issuer's approved schema. */
export class TranscriptMinimizedDocumentResponseDto {
  @ApiProperty() issuer_id!: string;
  @ApiProperty() schema_version!: number;
  @ApiProperty({ type: TranscriptMinimizedDocumentFieldsResponseDto })
  document!: TranscriptMinimizedDocumentFieldsResponseDto;
  @ApiProperty({
    type: [String],
    description: 'Requested field names the approved schema did not allow',
  })
  omitted_fields!: string[];
}
