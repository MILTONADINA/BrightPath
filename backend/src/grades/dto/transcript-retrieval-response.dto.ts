import { ApiProperty } from '@nestjs/swagger';

/** The notice sent with a fresh capability (no transcript attached). */
export class TranscriptRetrievalEmailNoticeResponseDto {
  @ApiProperty() subject!: string;
  @ApiProperty() body!: string;
}

/** FR-019: a minted retrieval capability; a replay returns no token again. */
export class TranscriptRetrievalCapabilityResponseDto {
  @ApiProperty() replayed!: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The capability token; null on a replayed mint',
  })
  capability!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: Date;
  @ApiProperty({
    type: TranscriptRetrievalEmailNoticeResponseDto,
    required: false,
    description: 'Present only on a fresh mint',
  })
  email_notice?: TranscriptRetrievalEmailNoticeResponseDto;
}

/** FR-019: wire shape of one transcript_custody_records row. */
export class TranscriptCustodyRecordResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) issuance_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ enum: ['physical_issue'] }) custody_kind!: string;
  @ApiProperty() recipient_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' }) receipt_at!: Date;
  @ApiProperty({ format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: Date;
}
