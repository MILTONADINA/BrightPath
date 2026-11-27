import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Page size when a list caller supplies no `limit` (the prior effective cap). */
export const ANALYTICS_DEFAULT_PAGE_SIZE = 100;

/**
 * Keyset query for analytics lists over mutable tenant data: `limit` (1-100)
 * and an opaque forward `after` cursor. Offset paging is reserved for
 * STATIC_BOUNDED catalogues (API_DESIGN_SPEC, "Exception: Offset Pagination").
 */
export class AnalyticsPageQueryDto {
  @ApiPropertyOptional({
    description: 'Number of items per page',
    type: 'integer',
    default: ANALYTICS_DEFAULT_PAGE_SIZE,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description:
      'Opaque cursor from the previous response `meta.nextCursor` (forward only)',
    maxLength: 2048,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}
