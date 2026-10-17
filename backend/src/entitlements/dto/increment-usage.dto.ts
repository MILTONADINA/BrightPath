import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { QuotaCounterKey } from '../quota-counter-key';

// Qualified so Swagger exposes counterKey/incrementBy instead of the finance
// endpoint's unrelated featureKey/increment request body.
export class EntitlementsIncrementUsageDto {
  @ApiProperty({
    description: 'Usage counter key to increment',
    enum: QuotaCounterKey,
  })
  @IsEnum(QuotaCounterKey)
  counterKey!: QuotaCounterKey;

  @ApiPropertyOptional({
    description: 'Amount to increment by (defaults to 1)',
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  // INV-CONTRACT-007 / INV-VERIFY-013: raw SQL adds this JS number into the
  // usage_counters BIGINT columns; values above the safe ceiling are rounded
  // before interpolation and cannot represent the caller's increment exactly.
  @Max(9_007_199_254_740_991)
  incrementBy?: number;
}
