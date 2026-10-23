import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { Transform } from 'class-transformer';

/**
 * Query for a LIVE_KEYSET list ordered by the immutable `id` tuple
 * (API_DESIGN_SPEC section 1). It advertises exactly the parameters the list
 * honours: `limit` (at most 100) and a uuid `after` cursor, validated here so a
 * malformed value is a 400 rather than a database cast error. `before`, `page`
 * and `sort` are deliberately absent: with `forbidNonWhitelisted` they are
 * rejected instead of being accepted and silently ignored.
 */
export class IdKeysetQueryDto {
  @ApiPropertyOptional({
    description: 'Number of items per page',
    default: 25,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  // Strict: `10abc` stays a string so @IsInt rejects it (parseInt would read 10).
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
  )
  limit?: number = 25;

  @ApiPropertyOptional({
    description:
      'Cursor for forward pagination: the `meta.nextCursor` of the previous page',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}
