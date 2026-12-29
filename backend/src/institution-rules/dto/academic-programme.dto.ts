import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsISO8601,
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

/** STRUCT-PROG-001..003. Bounds are the column sizes, not policy values. */

const NOT_BLANK = /\S/;
/** numeric(3,1), above zero. */
const DURATION = /^(?!0{1,2}(\.0)?$)\d{1,2}(\.\d)?$/;
/** An instant: a date, a time and an offset. */
const INSTANT =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

export class AcademicProgrammeSchoolDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class DraftAcademicProgrammeDto extends AcademicProgrammeSchoolDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The academic_programs id; omit for a new programme',
  })
  @IsOptional()
  @IsUUID()
  programme_id?: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  department_id!: string;

  @ApiProperty({ maxLength: 50 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(50)
  code!: string;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(255)
  name!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(100)
  program_type!: string;

  @ApiProperty({ example: '3.0', description: 'Years, as a decimal string' })
  @IsString()
  @Matches(DURATION)
  duration_years!: string;

  @ApiProperty({ minimum: 0, maximum: 2147483647 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  total_credits!: number;

  @ApiPropertyOptional({ maxLength: 4000 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  description?: string;

  @ApiPropertyOptional({ maxLength: 4000 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  requirements?: string;

  @ApiProperty({ description: 'Whether the school offers the programme' })
  @IsBoolean()
  is_offered!: boolean;

  @ApiProperty({ format: 'date-time' })
  @Matches(INSTANT)
  @IsISO8601({ strict: true })
  effective_from!: string;

  @ApiProperty({ minimum: 0, description: 'Published version read (0: none)' })
  @IsInt()
  @Min(0)
  @Max(2147483646)
  base_version!: number;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(500)
  reason!: string;
}

export class ListAcademicProgrammeDto extends AcademicProgrammeSchoolDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'next_cursor of the previous page' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}
