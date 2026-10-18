import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

/**
 * Keyset-only paging for the transport route lists. These reads honour just
 * `limit` and `after`, so no `page`, `before` or `sort` is declared: the
 * global whitelist pipe refuses them with a 400 instead of silently serving
 * page one.
 */
export class TransportCursorQueryDto {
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
  @Transform(({ value }) => parseInt(String(value), 10))
  limit?: number = 25;

  @ApiPropertyOptional({
    description:
      'Cursor for forward pagination (opaque string from previous response)',
  })
  @IsOptional()
  @IsString()
  after?: string;
}
