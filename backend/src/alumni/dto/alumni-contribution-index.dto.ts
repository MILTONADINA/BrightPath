import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL D3 - contribution index query (US-44.1, FR-007).
 * Keyset pagination over family id, at most 100 per page.
 */
export class ContributionIndexQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 25;

  @ApiPropertyOptional({
    description: 'Family id of the last row on the prior page',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}
