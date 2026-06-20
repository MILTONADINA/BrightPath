import {
  IsString,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsUUID,
  IsDateString,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateAssignmentDto {
  @ApiProperty({ description: 'Assignment title', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({
    description: 'Assignment description',
    maxLength: 10000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Detailed instructions for the assignment',
    maxLength: 10000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  instructions?: string;

  @ApiProperty({
    description: 'Type of assignment (e.g. homework, project)',
    maxLength: 100,
  })
  @IsString()
  @MaxLength(100)
  assignment_type!: string;

  @ApiProperty({ description: 'Course identifier', format: 'uuid' })
  @IsUUID()
  course_id!: string;

  @ApiProperty({
    description: 'Class section identifier (mapped to class_id)',
    format: 'uuid',
  })
  @IsUUID()
  class_section_id!: string; // Mapped to class_id

  @ApiPropertyOptional({ description: 'Subject identifier', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subject_id?: string;

  @ApiProperty({ description: 'Term identifier', format: 'uuid' })
  @IsUUID()
  term_id!: string;

  @ApiProperty({ description: 'Due date in ISO 8601 format' })
  @IsDateString()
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
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({
    description: 'Whether submissions are accepted after the due date',
  })
  @IsOptional()
  @IsBoolean()
  allow_late_submission?: boolean;

  @ApiPropertyOptional({
    description: 'Percentage penalty applied to late submissions (0-100)',
    minimum: 0,
    maximum: 100,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  late_penalty_percent?: number;
}
