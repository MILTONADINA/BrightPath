import {
  IsString,
  IsOptional,
  IsInt,
  IsUUID,
  IsDateString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTeacherAssessmentDto {
  @ApiProperty({ description: 'Assessment title', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  title!: string;

  @ApiProperty({
    description: 'Assessment type (e.g. quiz, exam, cat)',
    maxLength: 50,
  })
  @IsString()
  @MaxLength(50)
  type!: string;

  @ApiProperty({
    description: 'Class ID this assessment belongs to',
    format: 'uuid',
  })
  @IsUUID()
  class_id!: string;

  @ApiProperty({
    description: 'Subject ID this assessment belongs to',
    format: 'uuid',
  })
  @IsUUID()
  subject_id!: string;

  @ApiPropertyOptional({ description: 'Assessment date (ISO 8601)' })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({ description: 'Maximum marks for this assessment' })
  @IsOptional()
  // R14-08 (sibling): maps to assessments.max_marks (Int column). @IsInt rejects
  // a fractional max that the Int column + the @IsInt grade-write path reject.
  @IsInt()
  @Min(1)
  @Max(1000)
  @Type(() => Number)
  max_marks?: number;

  @ApiPropertyOptional({
    description: 'Term ID this assessment belongs to',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  term_id?: string;
}
