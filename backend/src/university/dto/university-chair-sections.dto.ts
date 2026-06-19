import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsInt,
  IsNotEmpty,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

/**
 * Body for POST /university/chair/sections.
 * Mirrors the portal createCourseSection() payload.
 */
export class CreateChairSectionDto {
  @ApiProperty({ description: 'University course ID', format: 'uuid' })
  @IsUUID()
  courseId!: string;

  @ApiProperty({ description: 'Section number/label', example: 'A' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  sectionNumber!: string;

  @ApiProperty({ description: 'Semester label', example: 'Fall 2026' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  semester!: string;

  @ApiProperty({ description: 'Academic year ID', format: 'uuid' })
  @IsUUID()
  academicYearId!: string;

  @ApiPropertyOptional({ description: 'Maximum enrollment', example: 50 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  maxEnrollment?: number;

  @ApiPropertyOptional({
    description: 'Section status',
    example: 'open',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}

/**
 * Body for PATCH /university/chair/sections/:id.
 * Currently only instructor reassignment is exposed.
 */
export class UpdateChairSectionDto {
  @ApiPropertyOptional({ description: 'Instructor user ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  instructor_id?: string;

  @ApiPropertyOptional({ description: 'Maximum enrollment' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  maxEnrollment?: number;

  @ApiPropertyOptional({ description: 'Section status' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}
