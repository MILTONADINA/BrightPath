import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, IsUUID, Length, Matches } from 'class-validator';

const FIXED_2 = '^\\d+\\.\\d{2}$';

/** The only delivery channel a receipt may be queued on; providers stay disabled. */
export const RECEIPT_DELIVERY_CHANNELS = ['portal'] as const;

export class RecordBoundaryReceiptIssueDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same receipt',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'The settlement (payment) the receipt evidences',
  })
  @IsUUID()
  payment_id!: string;
}

export class RecordBoundaryReceiptCorrectDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same correction',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @Length(1, 500)
  @Matches(/\S/, { message: 'reason must not be blank' })
  reason!: string;
}

export class RecordBoundaryReceiptDeliverDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent; a replay returns the same delivery operation',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Guardian who is to receive the receipt',
  })
  @IsUUID()
  recipient_guardian_id!: string;

  @ApiProperty({ enum: RECEIPT_DELIVERY_CHANNELS })
  @IsIn(RECEIPT_DELIVERY_CHANNELS)
  channel!: (typeof RECEIPT_DELIVERY_CHANNELS)[number];
}

export class RecordBoundaryReceiptResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) payment_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: 'integer', minimum: 1 }) version_no!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Newer version, when this one was corrected',
  })
  superseded_by_id!: string | null;
  @ApiProperty({ pattern: '^[0-9a-f]{64}$' }) content_digest!: string;
  @ApiProperty({ pattern: '^[0-9a-f]{64}$' }) source_version!: string;
  @ApiProperty({ minLength: 3, maxLength: 3 }) currency!: string;
  @ApiProperty({ type: String, pattern: FIXED_2 }) amount!: string;
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'The canonical content the digest covers',
  })
  content!: Record<string, unknown>;
  @ApiProperty({ type: String, nullable: true }) correction_reason!:
    string | null;
  @ApiProperty({ format: 'uuid' }) issued_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) issued_at!: string;
}

export class RecordBoundaryReceiptDeliveryResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) receipt_id!: string;
  @ApiProperty({ format: 'uuid' }) recipient_guardian_id!: string;
  @ApiProperty({ enum: RECEIPT_DELIVERY_CHANNELS }) channel!: string;
  @ApiProperty({
    enum: ['QUEUED'],
    description: 'Delivery state; it never changes settlement state',
  })
  state!: 'QUEUED';
  @ApiProperty({ type: String, format: 'date-time' }) requested_at!: string;
}
