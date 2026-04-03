import { IsString, IsOptional, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTeacherAssessmentDto {
  @ApiProperty({ description: 'Assessment title' })
  @IsString()
  title!: string;

  @ApiProperty({ description: 'Assessment type (e.g. quiz, exam, cat)' })
  @IsString()
  type!: string;

  @ApiProperty({ description: 'Class ID this assessment belongs to' })
  @IsString()
  class_id!: string;

  @ApiProperty({ description: 'Subject ID this assessment belongs to' })
  @IsString()
  subject_id!: string;

  @ApiPropertyOptional({ description: 'Assessment date (ISO 8601)' })
  @IsOptional()
  @IsString()
  date?: string;

  @ApiPropertyOptional({ description: 'Maximum marks for this assessment' })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  max_marks?: number;

  @ApiPropertyOptional({ description: 'Term ID this assessment belongs to' })
  @IsOptional()
  @IsString()
  term_id?: string;
}
