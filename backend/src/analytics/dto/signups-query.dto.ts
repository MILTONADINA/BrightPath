import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** Query for `GET /analytics/signups/recent`: look-back window in days. */
export class SignupsQueryDto {
  @ApiPropertyOptional({
    description: 'Look-back window in days (1-366)',
    type: 'integer',
    minimum: 1,
    maximum: 366,
    default: 30,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(366)
  days?: number;
}
