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
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  encodeCreatedAtCursor,
  encodeFirstUnseenCursor,
  type CreatedAtCursor,
} from '../../common/keyset-pagination.helper';

/** Page size when a list caller supplies no `limit` (API_DESIGN_SPEC: 25). */
export const ANALYTICS_DEFAULT_PAGE_SIZE = 25;

/**
 * Keyset query for analytics management lists over mutable tenant data:
 * `limit` (1-100, integer) and an opaque `after` cursor. There is no `page`;
 * offset paging is reserved for STATIC_BOUNDED catalogues (API_DESIGN_SPEC,
 * "Exception: Offset Pagination"), which neither risk alerts nor report
 * templates are.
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

type KeysetRow = { id: string; created_at: Date | string | null };

export interface KeysetPage<T> {
  data: T[];
  meta: {
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
    mode: 'LIVE_KEYSET';
  };
}

/** Validated limit, decoded cursor and the Prisma `take`/`cursor` window. */
export function keysetWindow(query?: { limit?: number; after?: string }) {
  const limit = query?.limit ?? ANALYTICS_DEFAULT_PAGE_SIZE;
  const cursor: CreatedAtCursor | null = decodeCreatedAtCursor(query?.after);
  return {
    limit,
    cursor,
    args: { take: limit + 1, ...createdAtCursorArgs(cursor) },
  };
}

/**
 * `{data, meta}` page; `next` is the first row NOT returned, if any. With
 * `after` set, `next` is instead the last row returned and the cursor resumes
 * strictly after it (used when the first unseen row may not be actor-visible).
 */
export function keysetPage<T>(
  data: T[],
  limit: number,
  next?: KeysetRow,
  after?: KeysetRow,
): KeysetPage<T> {
  const cursorRow = after ?? next;
  return {
    data,
    meta: {
      limit,
      hasMore: next !== undefined,
      nextCursor: cursorRow
        ? after
          ? encodeCreatedAtCursor(after)
          : encodeFirstUnseenCursor(cursorRow)
        : null,
      mode: 'LIVE_KEYSET',
    },
  };
}
