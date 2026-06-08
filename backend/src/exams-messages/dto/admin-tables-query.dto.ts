import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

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
  @IsString()
  sort?: string;
}
