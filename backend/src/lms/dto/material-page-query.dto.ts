import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { MATERIAL_PAGE_CAP } from '../lms-materials-types';

/** `page` is capped so a huge value cannot emit an unbounded SQL OFFSET. */
export const MATERIAL_MAX_PAGE = 100000;

/**
 * Offset paging shared by the three material list endpoints. The cap lives
 * here (class-validator) so it is published in OpenAPI and enforced by the
 * global ValidationPipe; `Number()` (not parseInt) rejects input like `5abc`.
 */
export class MaterialPageQueryDto {
  @ApiPropertyOptional({
    description: '1-based page',
    minimum: 1,
    maximum: MATERIAL_MAX_PAGE,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MATERIAL_MAX_PAGE)
  page?: number;

  @ApiPropertyOptional({
    description: 'Page size, 1-100 (default 100)',
    minimum: 1,
    maximum: MATERIAL_PAGE_CAP,
    default: MATERIAL_PAGE_CAP,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MATERIAL_PAGE_CAP)
  limit?: number;
}

export class MaterialDetailedQueryDto extends MaterialPageQueryDto {
  @ApiPropertyOptional({ description: 'Class section UUID' })
  @IsOptional()
  @IsString()
  classId?: string;
}

export class MaterialByClassQueryDto extends MaterialPageQueryDto {
  @ApiPropertyOptional({ description: 'Class section UUID' })
  @IsOptional()
  @IsString()
  classId?: string;
}

export class MaterialByCoursesQueryDto extends MaterialPageQueryDto {
  @ApiPropertyOptional({ description: 'Comma-separated list of course UUIDs' })
  @IsOptional()
  @IsString()
  courseIds?: string;
}
