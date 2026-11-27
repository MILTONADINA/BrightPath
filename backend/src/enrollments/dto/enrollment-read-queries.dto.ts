import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PageWindowQueryDto } from '../../common/dto/page-window.dto';
import { ENROLLMENT_STATUS_FILTER_VALUES } from '../../students/enrollment-status';

/**
 * Query DTOs for the enrollment read routes that take no envelope. Every key of
 * a route lives on ONE DTO: with the global `forbidNonWhitelisted` pipe, a
 * second `@Query()` parameter would reject the first one's keys.
 */
const STATUS_DOC = {
  description: 'Enrollment status filter',
  enum: ENROLLMENT_STATUS_FILTER_VALUES,
};

/** GET /enrollments/class/:classSectionId (+ /detailed). */
export class ClassRosterQueryDto extends PageWindowQueryDto {
  @ApiPropertyOptional(STATUS_DOC)
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @IsIn(ENROLLMENT_STATUS_FILTER_VALUES)
  status?: string;
}

/** GET /enrollments/check. */
export class CheckEnrollmentQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  classSectionId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academicYearId!: string;

  @ApiPropertyOptional(STATUS_DOC)
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @IsIn(ENROLLMENT_STATUS_FILTER_VALUES)
  status?: string;
}

/** GET /enrollments/stats. */
export class EnrollmentStatsQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Academic year' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;
}

/** GET /student-enrollments (legacy flat array). */
export class StudentEnrollmentsCompatQueryDto extends PageWindowQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Class section' })
  @IsOptional()
  @IsUUID()
  class_section_id?: string;

  @ApiPropertyOptional(STATUS_DOC)
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @IsIn(ENROLLMENT_STATUS_FILTER_VALUES)
  status?: string;
}
