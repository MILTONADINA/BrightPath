import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsUUID } from 'class-validator';

/** Body for POST /university/research/:id/examiners/:aid/receipts (FR-013 / US-77.6). */
export class ResearchReviewReceiptDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Review deadline for this appointment (ISO 8601 instant)',
    format: 'date-time',
  })
  @IsDateString()
  due_at!: string;

  @ApiProperty({
    description:
      "Whether the examiner's receipt is held (a lost receipt is false)",
  })
  @IsBoolean()
  receipt_received!: boolean;

  @ApiProperty({
    description: 'Whether the viva the programme rule requires is recorded',
  })
  @IsBoolean()
  viva_recorded!: boolean;
}

/** Examiner reference leaving the module (identity minimised). */
export class ResearchReviewExaminerDto {
  @ApiProperty({ description: 'Stable minimised examiner reference' })
  examinerRef!: string;

  @ApiProperty({ enum: ['examination'] })
  purpose!: 'examination';
}

/** Response for the review receipt and review state routes (FR-013). */
export class ResearchReviewStateDto {
  @ApiProperty({ format: 'uuid' })
  appointment_id!: string;

  @ApiProperty({ enum: ['completed', 'pending'] })
  state!: 'completed' | 'pending';

  @ApiProperty({
    required: false,
    enum: ['receipt_missing', 'viva_missing', 'rule_not_configured'],
    description: 'Why the review is pending; absent when completed',
  })
  reason?: 'receipt_missing' | 'viva_missing' | 'rule_not_configured';

  @ApiProperty({ description: 'The deadline has passed without completion' })
  overdue!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  due_at!: string | null;

  @ApiProperty({ type: ResearchReviewExaminerDto })
  examiner!: ResearchReviewExaminerDto;
}
