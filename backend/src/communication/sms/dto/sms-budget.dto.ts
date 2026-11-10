import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsUUID, Max, Min } from 'class-validator';

/**
 * Operator write of a new budget version (features/feature-09 FR-017). The tenant
 * comes from the operator's JWT only; the school cannot raise its own budget.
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
    maximum: 1120,
  })
  @IsInt()
  @Min(1)
  @Max(1120)
  max_bytes_per_message!: number;

  @ApiProperty({
    description: 'Maximum encoded segments in one SMS message',
    minimum: 1,
    maximum: 10,
  })
  @IsInt()
  @Min(1)
  @Max(10)
  max_segments_per_message!: number;

  @ApiProperty({
    description:
      'Segments admitted for the tenant in one rolling 24-hour period',
    minimum: 1,
    maximum: 10000000,
  })
  @IsInt()
  @Min(1)
  @Max(10000000)
  period_segment_allowance!: number;
}

export class SmsBudgetResponseDto {
  @ApiProperty() version!: number;
  @ApiProperty() max_bytes_per_message!: number;
  @ApiProperty() max_segments_per_message!: number;
  @ApiProperty() period_segment_allowance!: number;
}
