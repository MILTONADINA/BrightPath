import { ApiProperty } from '@nestjs/swagger';

/** FR-025: wire shape of one transcript_award_decisions row. */
export class TranscriptAwardDecisionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty() award_code!: string;
  @ApiProperty({ enum: ['approved', 'pending', 'withdrawn'] }) status!: string;
  @ApiProperty({ enum: ['granted', 'not_recorded', 'withdrawn'] })
  consent!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({
    type: String,
    format: 'int64',
    description: 'Postgres bigint sequence as a decimal string',
  })
  recorded_seq!: string;
  @ApiProperty({ format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: Date;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  corrects_decision_id!: string | null;
}

/** FR-025: wire shape of one transcript_disclosure_policies row. */
export class TranscriptDisclosurePolicyResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() issuer_id!: string;
  @ApiProperty() schema_version!: number;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: [String] }) disclosed_recognition_fields!: string[];
  @ApiProperty({ format: 'uuid' }) approved_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) approved_at!: Date;
}

/** An award kept off the transcript, with the reason. */
export class TranscriptRecognitionWithheldResponseDto {
  @ApiProperty() award_code!: string;
  @ApiProperty({
    enum: [
      'policy_not_configured',
      'no_approved_award',
      'consent_not_granted',
      'disclosure_not_authorized',
    ],
  })
  reason!: string;
}

/** FR-025: recognition fields a transcript may carry for one issuer. */
export class TranscriptRecognitionFieldsResponseDto {
  @ApiProperty({ type: [String] }) published!: string[];
  @ApiProperty({ type: [TranscriptRecognitionWithheldResponseDto] })
  withheld!: TranscriptRecognitionWithheldResponseDto[];
  @ApiProperty() issuer_id!: string;
  @ApiProperty({ type: Number, nullable: true })
  schema_version!: number | null;
}
