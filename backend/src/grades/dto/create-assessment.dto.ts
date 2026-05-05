import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsNumber,
  IsDateString,
  IsUUID,
} from 'class-validator';

export class CreateAssessmentDto {
  @ApiPropertyOptional({
    description: 'Tenant ID (usually derived from JWT)',
    format: 'uuid',
  })
  @IsUUID()
  @IsOptional()
  tenant_id!: string;

  @ApiProperty({ description: 'Assessment name', example: 'Mid-Term Exam' })
  @IsString()
  name!: string;

  @ApiPropertyOptional({
    description: 'Assessment type',
    example: 'exam',
    enum: ['cat', 'exam', 'quiz', 'assignment', 'project'],
  })
  @IsString()
  @IsOptional()
  type?: string;

  @ApiPropertyOptional({
    description: 'Weight in final grade (0-100)',
    example: 30,
  })
  @IsNumber()
  @IsOptional()
  weight?: number;

  @ApiPropertyOptional({ description: 'Maximum possible marks', example: 100 })
  @IsNumber()
  @IsOptional()
  max_marks?: number;

  @ApiPropertyOptional({ description: 'Due date', example: '2026-04-15' })
  @IsDateString()
  @IsOptional()
  due_date?: string;

  @ApiPropertyOptional({
    description: 'Status',
    enum: ['draft', 'published', 'locked', 'submitted', 'verified', 'released'],
  })
  @IsString()
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ description: 'Subject ID', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  subject_id?: string;

  @ApiPropertyOptional({ description: 'Class section ID', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  class_section_id?: string;

  @ApiPropertyOptional({ description: 'Class ID', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  class_id?: string;

  @ApiPropertyOptional({ description: 'Term ID', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  term_id?: string;
}
