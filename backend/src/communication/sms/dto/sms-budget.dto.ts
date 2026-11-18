import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsInt, IsUUID, Max, Min } from 'class-validator';

/** Largest value of the 32-bit integer columns; the only structural bound. */
const INT32_MAX = 2147483647;

/**
 * Operator write of a new budget version (features/feature-09 FR-017). The tenant
 * is taken from the operator route and must exist; the school cannot raise its own
 * budget. Limits are structural only (positive 32-bit integers): any cap is a field
 * the operator writes, never a value the platform invents.
 */
export class SetSmsBudgetDto {
  @ApiProperty({
    description: 'Idempotency key for this budget version',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Maximum UTF-8 bytes in one SMS message body',
    minimum: 1,
    maximum: INT32_MAX,
  })
  @IsInt()
  @Min(1)
  @Max(INT32_MAX)
  max_bytes_per_message!: number;

  @ApiProperty({
    description: 'Maximum encoded segments in one SMS message',
    minimum: 1,
    maximum: INT32_MAX,
  })
  @IsInt()
  @Min(1)
  @Max(INT32_MAX)
  max_segments_per_message!: number;

  @ApiProperty({
    description: 'Segments admitted for the tenant inside this budget period',
    minimum: 1,
    maximum: INT32_MAX,
  })
  @IsInt()
  @Min(1)
  @Max(INT32_MAX)
  period_segment_allowance!: number;

  @ApiProperty({
    description: 'Inclusive start of the budget period (ISO 8601 timestamp)',
    format: 'date-time',
  })
  @IsDateString()
  period_start!: string;

  @ApiProperty({
    description: 'Exclusive end of the budget period (ISO 8601 timestamp)',
    format: 'date-time',
  })
  @IsDateString()
  period_end!: string;
}

export class SmsBudgetResponseDto {
  @ApiProperty() version!: number;
  @ApiProperty() max_bytes_per_message!: number;
  @ApiProperty() max_segments_per_message!: number;
  @ApiProperty() period_segment_allowance!: number;
  @ApiProperty({ format: 'date-time' }) period_start!: Date;
  @ApiProperty({ format: 'date-time' }) period_end!: Date;
}
