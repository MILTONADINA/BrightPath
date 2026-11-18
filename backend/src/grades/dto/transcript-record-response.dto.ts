import { ApiProperty } from '@nestjs/swagger';
import type {
  AuthorityKey,
  TranscriptOperation,
} from '../transcript-authority-readiness.helper';

const OPERATIONS: TranscriptOperation[] = [
  'grade_mapping',
  'gpa',
  'official_transcript',
  'fee',
];
const AUTHORITIES: AuthorityKey[] = [
  'grading_scale',
  'gpa_rule',
  'issuer_schema',
  'fee_schedule',
  'disclosure_policy',
];
const KEY_STATES = ['active', 'superseded', 'revoked'] as const;

/** FR-017: wire shape of one append-only transcript_delivery_records row. */
export class TranscriptDeliveryRecordResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) request_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() purpose_code!: string;
  @ApiProperty() recipient_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) delivered_at!: Date;
  @ApiProperty({ enum: ['delivery_only'] }) claim!: string;
  @ApiProperty({ enum: ['not_evidenced', 'evidenced'] })
  outcome_status!: string;
  @ApiProperty({ type: String, nullable: true })
  outcome_evidence_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  outcome_observed_at!: Date | null;
  @ApiProperty({ format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: Date;
}

/** Wire shape of one transcript_disclosure_grants row. */
export class TranscriptDisclosureGrantResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() purpose_code!: string;
  @ApiProperty() recipient_id!: string;
  @ApiProperty({ enum: ['granted', 'withdrawn'] }) status!: string;
  @ApiProperty({ format: 'uuid' }) granted_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: Date;
}

/** Wire shape of one transcript_request_selections row. */
export class TranscriptRequestSelectionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) request_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty() purpose_code!: string;
  @ApiProperty() recipient_id!: string;
  @ApiProperty({ enum: ['official', 'unofficial'] }) transcript_type!: string;
  @ApiProperty({ format: 'uuid' }) selected_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) selected_at!: Date;
}

/** FR-014: wire shape of one transcript_label_records row. */
export class TranscriptLabelRecordResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) request_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ enum: ['interim', 'final'] }) scope!: string;
  @ApiProperty({ enum: ['official', 'unofficial'] }) authenticity!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  as_of!: Date | null;
  @ApiProperty() completeness_rule_satisfied!: boolean;
  @ApiProperty({ type: [String] }) pending_results!: string[];
  @ApiProperty({ type: [String] }) appealed_results!: string[];
  @ApiProperty({ type: [String] }) omitted_results!: string[];
  @ApiProperty({ format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: Date;
}

/** Whether a transcript operation may run; missing authorities when not. */
export class TranscriptReadinessResponseDto {
  @ApiProperty({ enum: ['ready', 'not_configured'] })
  status!: 'ready' | 'not_configured';
  @ApiProperty({
    enum: OPERATIONS,
    required: false,
    description: 'Present only when not_configured',
  })
  operation?: TranscriptOperation;
  @ApiProperty({
    enum: AUTHORITIES,
    isArray: true,
    required: false,
    description: 'Present only when not_configured',
  })
  missing?: AuthorityKey[];
}

/** A transcript document that verified against the issuer key version. */
export class TranscriptVerifyResponseDto {
  @ApiProperty({ enum: [true] }) verified!: boolean;
  @ApiProperty() issuer_id!: string;
  @ApiProperty() key_version!: number;
  @ApiProperty({ example: 'ed25519' }) algorithm!: string;
  @ApiProperty({ enum: ['active', 'superseded'] })
  key_state!: (typeof KEY_STATES)[number];
  @ApiProperty({ description: 'Digest of the exact document bytes' })
  digest!: string;
}

/** Re-verification result bound to one issuance record. */
export class TranscriptIssuanceVerificationResponseDto {
  @ApiProperty({ example: 'ed25519' }) algorithm!: string;
  @ApiProperty() key_version!: number;
  @ApiProperty() key_found!: boolean;
  @ApiProperty({ enum: KEY_STATES, nullable: true })
  key_state!: (typeof KEY_STATES)[number] | null;
  @ApiProperty({ enum: [true] }) digest_matches!: boolean;
  @ApiProperty() signature_valid!: boolean;
}

/** FR-015: an official transcript issuance record (no artifact bytes). */
export class TranscriptIssuanceRecordResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) request_id!: string;
  @ApiProperty() issuance_no!: number;
  @ApiProperty() issuer_id!: string;
  @ApiProperty() schema_version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) issued_at!: Date;
  @ApiProperty() artifact_digest!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  superseded_by!: string | null;
  @ApiProperty({ type: TranscriptIssuanceVerificationResponseDto })
  verification!: TranscriptIssuanceVerificationResponseDto;
}
