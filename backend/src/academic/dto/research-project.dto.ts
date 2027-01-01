import {
  IsString,
  IsOptional,
  IsUUID,
  IsDateString,
  IsArray,
  MaxLength,
  ArrayMaxSize,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Normalises the portal's `keywords` field, which is sent as a single
 * comma-separated string, into the `String[]` shape the
 * `research_projects.keywords` column expects.
 */
function toKeywordArray(value: unknown): string[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter((v) => v.length > 0);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((v) => v.trim())
      .filter((v) => v.length > 0);
  }
  return undefined;
}

export class CreateResearchProjectDto {
  @ApiProperty({
    description: 'Academic programme in the enrolment school',
    format: 'uuid',
  })
  @IsUUID()
  academic_program_id!: string;

  @ApiProperty({ description: 'Project title' })
  @IsString()
  @MaxLength(500)
  title!: string;

  @ApiPropertyOptional({ description: 'Project abstract', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  abstract?: string;

  @ApiProperty({ description: 'Research type (e.g. thesis, dissertation)' })
  @IsString()
  @MaxLength(50)
  research_type!: string;

  @ApiProperty({
    description: 'Student program enrollment identifier',
    format: 'uuid',
  })
  @IsUUID()
  student_program_enrollment_id!: string;

  @ApiProperty({ description: 'Supervisor (staff) identifier', format: 'uuid' })
  @IsUUID()
  supervisor_id!: string;

  @ApiPropertyOptional({
    description: 'Co-supervisor (staff) identifier',
    format: 'uuid',
  })
  @IsUUID()
  @IsOptional()
  co_supervisor_id?: string;

  @ApiPropertyOptional({ description: 'Project status' })
  @IsString()
  @MaxLength(50)
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ description: 'Proposal date (ISO 8601)' })
  @IsDateString()
  @IsOptional()
  proposal_date?: string;

  @ApiPropertyOptional({
    maxItems: 50,
    description: 'Keywords (comma-separated string or array)',
    type: [String],
  })
  @Transform(({ value }) => toKeywordArray(value))
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  @IsOptional()
  @ArrayMaxSize(50)
  keywords?: string[];
}

export class UpdateResearchProjectDto {
  @ApiPropertyOptional({
    description: 'Student program enrollment identifier',
    format: 'uuid',
  })
  @IsUUID()
  @IsOptional()
  student_program_enrollment_id?: string;

  @ApiPropertyOptional({ description: 'Project title' })
  @IsString()
  @MaxLength(500)
  @IsOptional()
  title?: string;

  @ApiPropertyOptional({ description: 'Project abstract', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  abstract?: string;

  @ApiPropertyOptional({ description: 'Research type' })
  @IsString()
  @MaxLength(50)
  @IsOptional()
  research_type?: string;

  @ApiPropertyOptional({
    description: 'Co-supervisor (staff) identifier',
    format: 'uuid',
  })
  @IsUUID()
  @IsOptional()
  co_supervisor_id?: string;

  @ApiPropertyOptional({
    description: 'Supervisor (staff) identifier',
    format: 'uuid',
  })
  @IsUUID()
  @IsOptional()
  supervisor_id?: string;

  @ApiPropertyOptional({ description: 'Project status' })
  @IsString()
  @MaxLength(50)
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ description: 'Proposal date (ISO 8601)' })
  @IsDateString()
  @IsOptional()
  proposal_date?: string;

  @ApiPropertyOptional({ description: 'Submission date (ISO 8601)' })
  @IsDateString()
  @IsOptional()
  submission_date?: string;

  @ApiPropertyOptional({
    maxItems: 50,
    description: 'Keywords (comma-separated string or array)',
    type: [String],
  })
  @Transform(({ value }) => toKeywordArray(value))
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  @IsOptional()
  @ArrayMaxSize(50)
  keywords?: string[];
}
