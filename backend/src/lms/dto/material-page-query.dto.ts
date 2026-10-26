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
  registerDecorator,
} from 'class-validator';
import { MATERIAL_PAGE_CAP } from '../lms-materials-types';

/** At most `max` non-empty comma-separated entries (count, not just length). */
function MaxCsvItems(max: number) {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: 'maxCsvItems',
      target: target.constructor,
      propertyName,
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' &&
          value.split(',').filter((part) => part.trim().length > 0).length <=
            max,
        defaultMessage: () => `at most ${max} comma-separated ids are allowed`,
      },
    });
}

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
    type: 'integer',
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
    type: 'integer',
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
  @ApiPropertyOptional({ description: 'Class section UUID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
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
  @MaxCsvItems(MATERIAL_MAX_COURSE_IDS)
  courseIds?: string;
}
