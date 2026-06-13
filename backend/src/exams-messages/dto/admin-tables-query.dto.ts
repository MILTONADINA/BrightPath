import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

/**
 * Query params for GET /admin/tables/:table (the admin DB browser).
 * Pagination is 0-indexed (matches the data-grid caller); sort is a
 * "column:direction" string.
 */
export class AdminTablesQueryDto {
  @ApiPropertyOptional({ description: '0-indexed page number.', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  page?: number;

  @ApiPropertyOptional({ description: 'Rows per page (max 100).', default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @ApiPropertyOptional({
    description: 'Sort directive in "column:direction" form.',
    example: 'created_at:desc',
  })
  @IsOptional()
  // R13-04: the column half of this string is used verbatim as a Prisma orderBy
  // key, so a malformed value would otherwise reach the DB. Reject anything that
  // is not `field_name:asc|desc` up front (mirrors the shared PaginationQueryDto)
  // — the column is then allowlist-checked against the known sortable columns in
  // the service so an unknown column returns a clean 400, never a Prisma 500.
  @Matches(/^[a-z_]+:(asc|desc)$/, {
    message: 'Sort must be in format field_name:asc or field_name:desc',
  })
  sort?: string;
}
