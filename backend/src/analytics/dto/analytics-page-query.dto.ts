import { ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/** Page size used when a list caller supplies no `limit` (max is 100). */
export const ANALYTICS_DEFAULT_PAGE_SIZE = 100;

/**
 * 1-based `page` + `limit` (max 100) for analytics management lists. Bounds
 * match the shared pagination DTO; the default page size is 100, documented
 * here because the shared DTO advertises 25.
 */
export class AnalyticsPageQueryDto extends PickType(PaginationQueryDto, [
  'page',
] as const) {
  @ApiPropertyOptional({
    description: 'Number of items per page',
    default: ANALYTICS_DEFAULT_PAGE_SIZE,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => parseInt(String(value), 10))
  limit?: number;
}

/** Prisma `skip`/`take` window for a validated page query. */
export function pageWindow(query?: { page?: number; limit?: number }): {
  skip: number;
  take: number;
} {
  const take = query?.limit ?? ANALYTICS_DEFAULT_PAGE_SIZE;
  return { skip: ((query?.page ?? 1) - 1) * take, take };
}
