import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the enrolment list routes. `@db.Date` columns serialize as
 * an ISO-8601 timestamp (midnight UTC), not a bare date, because Prisma returns
 * a JS Date.
 */
export class EnrollmentStudentRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  first_name!: string;

  @ApiProperty()
  last_name!: string;

  @ApiProperty()
  admission_number!: string;
}

export class EnrollmentGradeLevelRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class EnrollmentClassSectionRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: EnrollmentGradeLevelRefDto, nullable: true })
  grade_levels!: EnrollmentGradeLevelRefDto | null;
}

/** The scalar columns of a `student_enrollments` row, shared by every enrolment read. */
export class EnrollmentRowResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  academic_year_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  term_id!: string | null;

  @ApiProperty({ format: 'uuid' })
  grade_level_id!: string;

  @ApiProperty({ format: 'uuid' })
  class_section_id!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty({ format: 'date-time' })
  enrollment_date!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  completion_date!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  promoted_to!: string | null;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
  })
  transfer_details!: Record<string, unknown> | null;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ format: 'date-time' })
  updated_at!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  deleted_at!: string | null;
}

export class EnrollmentListItemResponseDto extends EnrollmentRowResponseDto {
  @ApiProperty({ type: EnrollmentStudentRefDto })
  students!: EnrollmentStudentRefDto;

  @ApiProperty({ type: EnrollmentClassSectionRefDto })
  class_sections!: EnrollmentClassSectionRefDto;

  @ApiProperty({
    enum: ['membership', 'enrolment'],
    description: '`id` serves only the actions of this kind of row',
  })
  record_kind!: 'membership' | 'enrolment';
}

export class EnrollmentListMetaDto {
  @ApiProperty({ type: 'integer' })
  total!: number;

  @ApiProperty({ type: 'integer' })
  page!: number;

  @ApiProperty({ type: 'integer' })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;
}

export class EnrollmentListResponseDto {
  @ApiProperty({ type: [EnrollmentListItemResponseDto] })
  data!: EnrollmentListItemResponseDto[];

  @ApiProperty({ type: EnrollmentListMetaDto })
  meta!: EnrollmentListMetaDto;
}

/** One row of the flat `GET /student-enrollments` array (see its select). */
export class StudentEnrollmentRowResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  class_section_id!: string;

  @ApiProperty({ format: 'uuid' })
  academic_year_id!: string;

  @ApiProperty({ format: 'uuid' })
  grade_level_id!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty({ format: 'date-time' })
  enrollment_date!: string;
}
