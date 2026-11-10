import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';

/** Approved abuse or safeguarding purposes (features/feature-09 FR-016). */
export const MESSAGE_REPORT_PURPOSES = ['abuse', 'safeguarding'] as const;
export type MessageReportPurpose = (typeof MESSAGE_REPORT_PURPOSES)[number];

/**
 * A closed reason catalogue. Free text is deliberately not accepted: the report
 * records the category and a digest of the reported content, not a copy of it.
 */
export const MESSAGE_REPORT_REASONS = [
  'harassment',
  'threat',
  'sexual_content',
  'safeguarding_concern',
  'other',
] as const;
export type MessageReportReason = (typeof MESSAGE_REPORT_REASONS)[number];

export class CreateMessageReportDto {
  @ApiProperty({
    description: 'Idempotency key for this report',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Conversation of the reported message',
    format: 'uuid',
  })
  @IsUUID()
  conversation_id!: string;

  @ApiProperty({ description: 'The reported message', format: 'uuid' })
  @IsUUID()
  message_id!: string;

  @ApiProperty({ enum: MESSAGE_REPORT_PURPOSES })
  @IsIn(MESSAGE_REPORT_PURPOSES)
  purpose!: MessageReportPurpose;

  @ApiProperty({ enum: MESSAGE_REPORT_REASONS })
  @IsIn(MESSAGE_REPORT_REASONS)
  reason_code!: MessageReportReason;
}

export class MessageReportResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  conversation_id!: string;

  @ApiProperty({ format: 'uuid' })
  message_id!: string;

  @ApiProperty({ enum: MESSAGE_REPORT_PURPOSES })
  purpose!: string;

  @ApiProperty({ enum: MESSAGE_REPORT_REASONS })
  reason_code!: string;

  @ApiProperty({
    enum: ['open'],
    description: 'A report is never a finding; it stays open here',
  })
  status!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: Date;
}
