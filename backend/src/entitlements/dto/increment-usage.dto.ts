import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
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
  incrementBy?: number;
}
