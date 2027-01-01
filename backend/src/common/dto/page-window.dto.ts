import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { Transform } from 'class-transformer';
import { queryInt } from './query-int.transform';

import {
  PAGE_WINDOW_DEFAULT_LIMIT,
  PAGE_WINDOW_MAX_LIMIT,
  PAGE_WINDOW_MAX_PAGE,
} from './page-window-limits';

export {
  PAGE_WINDOW_DEFAULT_LIMIT,
  PAGE_WINDOW_MAX_LIMIT,
  PAGE_WINDOW_MAX_PAGE,
};

/**
 * Page window for plain-array list routes whose response is not an envelope.
 * Such a route used to `take: 100` (or 1000) with no way to ask for the rest, so
 * a larger result was silently truncated. `page`/`limit` make the window part of
 * the contract: a page shorter than `limit` is the last one, a full page means
 * "request page + 1". Ordering is total (id tiebreaker) so pages never overlap.
 */
export class PageWindowQueryDto {
  @ApiPropertyOptional({
    description:
      'Rows per page. A page shorter than `limit` is the last page; a full page means more rows may follow - request page + 1.',
    type: 'integer',
    default: PAGE_WINDOW_DEFAULT_LIMIT,
    minimum: 1,
    maximum: PAGE_WINDOW_MAX_LIMIT,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100) // == PAGE_WINDOW_MAX_LIMIT; a literal so the FR-014 inventory reads it
  @Transform(({ value }) => queryInt(value))
  limit?: number;

  @ApiPropertyOptional({
    description: 'Page number (1-based)',
    type: 'integer',
    default: 1,
    minimum: 1,
    maximum: PAGE_WINDOW_MAX_PAGE,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(PAGE_WINDOW_MAX_PAGE)
  @Transform(({ value }) => queryInt(value))
  page?: number;
}

export interface PageWindow {
  page?: number;
  limit?: number;
}

/** `skip`/`take` for a page window; defaults and clamps at the service boundary. */
export function pageWindow(
  page?: number,
  limit?: number,
): { skip: number; take: number } {
  const take = Math.min(
    Math.max(limit ?? PAGE_WINDOW_DEFAULT_LIMIT, 1),
    PAGE_WINDOW_MAX_LIMIT,
  );
  return { skip: (Math.max(page ?? 1, 1) - 1) * take, take };
}
