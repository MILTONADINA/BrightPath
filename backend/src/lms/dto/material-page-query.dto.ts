import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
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

/** Most course ids one by-courses read accepts (UUIDs are 36 characters). */
export const MATERIAL_MAX_COURSE_IDS = 50;

export class MaterialDetailedQueryDto extends MaterialPageQueryDto {
  @ApiPropertyOptional({ description: 'Class section UUID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  classId?: string;
}

/** GET /lms/materials: the filters are ids, validated before they reach SQL. */
export class MaterialListQueryDto extends MaterialPageQueryDto {
  @ApiPropertyOptional({ description: 'Course UUID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @ApiPropertyOptional({ description: 'Subject UUID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiPropertyOptional({ description: 'Class section UUID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  classId?: string;
}

export class MaterialByClassQueryDto extends MaterialPageQueryDto {
  @ApiPropertyOptional({ description: 'Class section UUID' })
  @IsOptional()
  @IsString()
  classId?: string;
}

export class MaterialByCoursesQueryDto extends MaterialPageQueryDto {
  @ApiPropertyOptional({
    description: `Comma-separated list of at most ${MATERIAL_MAX_COURSE_IDS} course UUIDs`,
    maxLength: MATERIAL_MAX_COURSE_IDS * 37 - 1,
  })
  @IsOptional()
  @IsString()
  @MaxLength(MATERIAL_MAX_COURSE_IDS * 37 - 1)
  courseIds?: string;
}
