import { IsString, IsOptional, IsNumber, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAssignmentDto {
  @ApiProperty({ description: 'Assignment title' })
  @IsString()
  title!: string;

  @ApiPropertyOptional({ description: 'Assignment description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Detailed instructions for the assignment',
  })
  @IsOptional()
  @IsString()
  instructions?: string;

  @ApiProperty({ description: 'Type of assignment (e.g. homework, project)' })
  @IsString()
  assignment_type!: string;

  @ApiProperty({ description: 'Course identifier' })
  @IsString()
  course_id!: string;

  @ApiProperty({ description: 'Class section identifier (mapped to class_id)' })
  @IsString()
  class_section_id!: string; // Mapped to class_id

  @ApiPropertyOptional({ description: 'Subject identifier' })
  @IsOptional()
  @IsString()
  subject_id?: string;

  @ApiProperty({ description: 'Term identifier' })
  @IsString()
  term_id!: string;

  @ApiProperty({ description: 'Due date in ISO 8601 format' })
  @IsString()
  due_date!: string;

  @ApiProperty({ description: 'Total points (mapped to max_score)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1, {
    message: 'total_points must be greater than 0 (used as a score divisor)',
  })
  @Max(1000)
  total_points!: number; // Mapped to max_score

  @ApiPropertyOptional({
    description: 'Assignment status (e.g. draft, published)',
  })
  @IsOptional()
  @IsString()
  status?: string;
}
