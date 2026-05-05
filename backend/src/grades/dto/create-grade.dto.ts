import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsNumber,
  IsOptional,
  Min,
  IsInt,
} from 'class-validator';

export class CreateGradeDto {
  @ApiProperty({ description: 'Tenant ID', format: 'uuid' })
  @IsUUID()
  tenant_id!: string;

  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Subject ID', format: 'uuid' })
  @IsUUID()
  subject_id!: string;

  @ApiProperty({ description: 'Assessment ID', format: 'uuid' })
  @IsUUID()
  assessment_id!: string;

  @ApiProperty({ description: 'Class ID', format: 'uuid' })
  @IsUUID()
  class_id!: string;

  @ApiProperty({ description: 'Term ID', format: 'uuid' })
  @IsUUID()
  term_id!: string;

  @ApiProperty({ description: 'Marks obtained', example: 85, minimum: 0 })
  @IsNumber()
  @Min(0)
  marks_obtained!: number;

  @ApiProperty({
    description: 'Maximum possible marks',
    example: 100,
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  max_marks!: number;

  @ApiPropertyOptional({
    description: 'Letter grade (e.g., A, B+, C)',
    example: 'A',
  })
  @IsString()
  @IsOptional()
  letter_grade?: string;

  @ApiPropertyOptional({ description: 'Grade points', example: 12 })
  @IsInt()
  @IsOptional()
  points?: number;

  @ApiPropertyOptional({
    description: 'Teacher remarks',
    example: 'Excellent performance',
  })
  @IsString()
  @IsOptional()
  remarks?: string;
}
