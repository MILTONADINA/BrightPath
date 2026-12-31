/** INV-VERIFY-202: the school lifecycle lists are keyset paged, never offset. */
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { queryInt } from '../../common/dto/query-int.transform';

export const COMM_PAGE_DEFAULT = 25;

export class CommKeysetQueryDto {
  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The next_cursor of the page before',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

/** `rows` is one more than `limit` when another page follows. */
export function keysetPage<T>(
  rows: T[],
  limit: number,
  idOf: (row: T) => string,
) {
  const has_more = rows.length > limit;
  const items = has_more ? rows.slice(0, limit) : rows;
  return {
    items,
    pagination: 'LIVE_KEYSET' as const,
    has_more,
    next_cursor: has_more ? idOf(items[items.length - 1]) : null,
  };
}
