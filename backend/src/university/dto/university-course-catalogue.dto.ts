import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Feature 88 FR-025: the fields of one course version. */
export class CourseFieldsDto {
  @ApiProperty({ maxLength: 32, example: 'CSC101' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  @Matches(/^[A-Za-z0-9](?:[A-Za-z0-9 ._/-]*[A-Za-z0-9])?$/)
  code!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ minimum: 0, maximum: 100 })
  @IsInt()
  @Min(0)
  @Max(100)
  credits!: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 1000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  lecture_hours?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 1000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  lab_hours?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 1000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  tutorial_hours?: number;
}

export class CreateCourseCatalogueDraftDto extends CourseFieldsDto {
  @ApiProperty({ format: 'uuid', description: 'Idempotency key' })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The course a new version is drafted for; omit for a new one',
  })
  @IsOptional()
  @IsUUID()
  course_id?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Required for a new course; a version keeps its department',
  })
  @IsOptional()
  @IsUUID()
  department_id?: string;
}

export class CourseCatalogueRevisionDto {
  @ApiProperty({ minimum: 1, description: 'The draft revision last read' })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_revision!: number;
}

export class EditCourseCatalogueDraftDto extends CourseFieldsDto {
  @ApiProperty({ minimum: 1, description: 'The draft revision last read' })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_revision!: number;
}

export class CourseCataloguePageQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  department_id?: string;
}
