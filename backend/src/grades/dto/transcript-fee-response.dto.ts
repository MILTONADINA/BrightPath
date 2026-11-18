import { ApiProperty } from '@nestjs/swagger';

/** FR-020: wire shape of one transcript_fee_obligations row (exact money). */
export class TranscriptFeeObligationResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) request_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ example: '150.00', description: 'Exact decimal string' })
  amount!: string;
  @ApiProperty({ example: 'KES', minLength: 3, maxLength: 3 })
  currency!: string;
  @ApiProperty() minor_unit_exponent!: number;
  @ApiProperty() schedule_version!: number;
  @ApiProperty({ format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: Date;
}

/** Retrieval access for one request; a fee never denies a protected right. */
export class TranscriptRetrievalAccessResponseDto {
  @ApiProperty({ format: 'uuid' }) request_id!: string;
  @ApiProperty({ enum: ['granted', 'held'] }) access!: 'granted' | 'held';
  @ApiProperty({ enum: ['outstanding', 'settled'] })
  fee_status!: 'outstanding' | 'settled';
}

/** Total of a student's current fee obligations in one currency. */
export class TranscriptFeeTotalResponseDto {
  @ApiProperty({ type: String, nullable: true, example: 'KES' })
  currency!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Exact decimal string; null when nothing is owed',
  })
  amount!: string | null;
  @ApiProperty() request_count!: number;
}
