import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Query parameters for the teacher's personal activity feed. `limit` is
 * clamped to 1-100, `offset` is a non-negative cursor; both are optional and
 * coerced from the query string.
 */
export class TeacherActivityFeedQueryDto {
  @ApiPropertyOptional({
    description: 'Maximum number of feed items to return (1-100)',
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Number of feed items to skip',
    minimum: 0,
    default: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}
