import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { queryInt } from '../../common/dto/query-int.transform';

/** One live keyset page of the communication lifecycle lists, 100 at most. */
export class CommKeysetQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({
    type: 'integer',
    default: 25,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => queryInt(value))
  limit?: number;
}

export class CommKeysetPageDto {
  @ApiProperty() total!: number;
  @ApiProperty() limit!: number;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

/** Seek past the cursor row of an ordering that ends in `id`. */
export const afterCursor = (cursor: string | undefined) => ({
  skip: cursor ? 1 : 0,
  ...(cursor ? { cursor: { id: cursor } } : {}),
});

/** `rows` were read with one extra row, which says whether more follow. */
export function commPage<T>(
  rows: T[],
  total: number,
  limit: number,
  keyOf: (row: T) => string,
) {
  const items = rows.slice(0, limit);
  return {
    items,
    total,
    limit,
    next_cursor: rows.length > limit ? keyOf(items[items.length - 1]) : null,
    pagination: 'LIVE_KEYSET' as const,
  };
}
