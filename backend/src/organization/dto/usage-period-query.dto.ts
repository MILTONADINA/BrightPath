import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional } from 'class-validator';

/** Optional snapshot-date range filter for the tenant usage list. */
export class UsagePeriodQueryDto {
  @ApiPropertyOptional({ description: 'Inclusive lower bound (ISO date)' })
  @IsOptional()
  @IsDateString()
  periodStart?: string;

  @ApiPropertyOptional({ description: 'Inclusive upper bound (ISO date)' })
  @IsOptional()
  @IsDateString()
  periodEnd?: string;
}
