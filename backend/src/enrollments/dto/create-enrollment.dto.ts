import { IsNotEmpty, IsUUID, IsOptional, IsDateString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateEnrollmentDto {
  @ApiProperty({ description: 'Student identifier', format: 'uuid' })
  @IsNotEmpty()
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Class section identifier', format: 'uuid' })
  @IsNotEmpty()
  @IsUUID()
  class_section_id!: string;

  @ApiProperty({ description: 'Grade level identifier', format: 'uuid' })
  @IsNotEmpty()
  @IsUUID()
  grade_level_id!: string;

  @ApiProperty({ description: 'Academic year identifier', format: 'uuid' })
  @IsNotEmpty()
  @IsUUID()
  academic_year_id!: string;

  @ApiPropertyOptional({ description: 'Enrollment date in ISO 8601 format' })
  @IsOptional()
  @IsDateString()
  enrollment_date?: string;
}
