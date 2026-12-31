import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  EnrollmentClassSectionRefDto,
  EnrollmentRowResponseDto,
  EnrollmentStudentRefDto,
} from './enrollment-list-response.dto';

/**
 * Response shapes of the by-student / by-class / check enrolment reads. Each
 * mirrors the `include` of its query (enrollments-lists.service.ts). `@db.Date`
 * columns serialize as ISO-8601 timestamps.
 */
export class EnrollmentAcademicYearRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class EnrollmentAcademicYearDetailRefDto extends EnrollmentAcademicYearRefDto {
  @ApiProperty({ format: 'date-time' })
  start_date!: string;

  @ApiProperty({ format: 'date-time' })
  end_date!: string;
}

export class EnrollmentProfileNameRefDto {
  @ApiProperty({ type: String, nullable: true })
  full_name!: string | null;
}

export class EnrollmentStudentWithProfileRefDto extends EnrollmentStudentRefDto {
  @ApiProperty({ type: EnrollmentProfileNameRefDto, nullable: true })
  profiles!: EnrollmentProfileNameRefDto | null;
}

/** A row of an enrolment list: it says what it is (FR-016.b). */
export class EnrollmentListedRowResponseDto extends EnrollmentRowResponseDto {
  @ApiProperty({
    enum: ['membership', 'enrolment'],
    description: '`id` serves only the actions of this kind of row',
  })
  record_kind!: 'membership' | 'enrolment';
}

/** `GET /enrollments/student/{studentId}` */
export class EnrollmentByStudentItemDto extends EnrollmentListedRowResponseDto {
  @ApiProperty({ type: EnrollmentClassSectionRefDto })
  class_sections!: EnrollmentClassSectionRefDto;

  @ApiProperty({ type: EnrollmentAcademicYearRefDto })
  academic_years!: EnrollmentAcademicYearRefDto;
}

/** `GET /enrollments/student/{studentId}/detailed` */
export class EnrollmentByStudentDetailedItemDto extends EnrollmentListedRowResponseDto {
  @ApiProperty({ type: EnrollmentStudentRefDto })
  students!: EnrollmentStudentRefDto;

  @ApiProperty({ type: EnrollmentClassSectionRefDto })
  class_sections!: EnrollmentClassSectionRefDto;

  @ApiProperty({ type: EnrollmentAcademicYearDetailRefDto })
  academic_years!: EnrollmentAcademicYearDetailRefDto;
}

/** `GET /enrollments/class/{classSectionId}` */
export class EnrollmentByClassItemDto extends EnrollmentListedRowResponseDto {
  @ApiProperty({ type: EnrollmentStudentRefDto })
  students!: EnrollmentStudentRefDto;
}

/** `GET /enrollments/class/{classSectionId}/detailed` */
export class EnrollmentByClassDetailedItemDto extends EnrollmentListedRowResponseDto {
  @ApiProperty({ type: EnrollmentStudentWithProfileRefDto })
  students!: EnrollmentStudentWithProfileRefDto;

  @ApiProperty({ type: EnrollmentClassSectionRefDto })
  class_sections!: EnrollmentClassSectionRefDto;
}

/** `GET /enrollments/stats`: enrolment totals over the caller's school (or taught learners). */
export class EnrollmentStatsResponseDto {
  @ApiProperty({ type: 'integer' })
  total!: number;

  @ApiProperty({ type: 'integer', description: 'Enrolled (enrolled|active)' })
  active!: number;

  @ApiProperty({ type: 'integer' })
  withdrawn!: number;
}

/** `GET /enrollments/class/{classSectionId}/stats`. */
export class ClassEnrollmentStatsResponseDto extends EnrollmentStatsResponseDto {
  @ApiProperty({ type: 'integer' })
  pending!: number;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'The section capacity; absent when the section is not found',
  })
  capacity?: number | null;
}

/** `GET /enrollments/class/{classSectionId}/count`. */
export class ActiveEnrollmentCountResponseDto {
  @ApiProperty({ type: 'integer', description: 'Enrolled (enrolled|active)' })
  count!: number;
}
