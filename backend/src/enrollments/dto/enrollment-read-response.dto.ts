import { ApiProperty } from '@nestjs/swagger';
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

/** `GET /enrollments/student/{studentId}` */
export class EnrollmentByStudentItemDto extends EnrollmentRowResponseDto {
  @ApiProperty({ type: EnrollmentClassSectionRefDto })
  class_sections!: EnrollmentClassSectionRefDto;

  @ApiProperty({ type: EnrollmentAcademicYearRefDto })
  academic_years!: EnrollmentAcademicYearRefDto;
}

/** `GET /enrollments/student/{studentId}/detailed` */
export class EnrollmentByStudentDetailedItemDto extends EnrollmentRowResponseDto {
  @ApiProperty({ type: EnrollmentStudentRefDto })
  students!: EnrollmentStudentRefDto;

  @ApiProperty({ type: EnrollmentClassSectionRefDto })
  class_sections!: EnrollmentClassSectionRefDto;

  @ApiProperty({ type: EnrollmentAcademicYearDetailRefDto })
  academic_years!: EnrollmentAcademicYearDetailRefDto;
}

/** `GET /enrollments/class/{classSectionId}` */
export class EnrollmentByClassItemDto extends EnrollmentRowResponseDto {
  @ApiProperty({ type: EnrollmentStudentRefDto })
  students!: EnrollmentStudentRefDto;
}

/** `GET /enrollments/class/{classSectionId}/detailed` */
export class EnrollmentByClassDetailedItemDto extends EnrollmentRowResponseDto {
  @ApiProperty({ type: EnrollmentStudentWithProfileRefDto })
  students!: EnrollmentStudentWithProfileRefDto;

  @ApiProperty({ type: EnrollmentClassSectionRefDto })
  class_sections!: EnrollmentClassSectionRefDto;
}
