import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsUUID,
  IsInt,
  Min,
  Max,
  IsString,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Query params for GET /university/course-offerings.
 * Mirrors the portal call fetchCourseOfferings(academicYearId?, semester?).
 */
export class CourseOfferingsQueryDto {
  @ApiPropertyOptional({ description: 'Academic year filter', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Semester number filter', example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3)
  semester?: number;

  @ApiPropertyOptional({ description: 'Course code or name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100000, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/**
 * Query params for GET /university/course-registrations.
 * Mirrors fetchStudentCourseRegistrations(studentId, enrollmentId?).
 */
export class CourseRegistrationsQueryDto {
  @ApiPropertyOptional({ description: 'Filter by student', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    description: 'Filter by program enrollment',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  enrollmentId?: string;
}
