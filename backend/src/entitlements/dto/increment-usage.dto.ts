import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// Qualified so Swagger exposes counterKey/incrementBy instead of the finance
// endpoint's unrelated featureKey/increment request body.
export class EntitlementsIncrementUsageDto {
  @ApiProperty({ description: 'Usage counter key to increment' })
  @IsString()
  counterKey!: string;

  @ApiPropertyOptional({
    description: 'Amount to increment by (defaults to 1)',
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  incrementBy?: number;
}
