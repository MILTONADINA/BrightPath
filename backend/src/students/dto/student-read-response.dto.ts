import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Response shapes of the student read routes (`GET /students`, `/stats`,
 * `/count`, `/{id}`). `@db.Date` columns serialize as an ISO-8601 timestamp
 * (midnight UTC), not a bare date, because Prisma returns a JS Date.
 */
export class StudentListClassRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class StudentListSectionRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: StudentListClassRefDto })
  classes!: StudentListClassRefDto;
}

export class StudentListEnrollmentRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  term_id!: string | null;

  @ApiProperty({ type: StudentListSectionRefDto })
  class_sections!: StudentListSectionRefDto;
}

export class StudentListGuardianRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  first_name!: string;

  @ApiProperty({ type: String, nullable: true })
  last_name!: string | null;

  @ApiProperty()
  phone_primary!: string;
}

export class StudentListGuardianLinkDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: StudentListGuardianRefDto })
  guardians!: StudentListGuardianRefDto;
}

/** One row of `GET /students` (STUDENTS_LIST_SELECT; a WARDEN gets the four identity columns only). */
export class StudentListItemResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  admission_number!: string;

  @ApiProperty()
  first_name!: string;

  @ApiProperty({ type: String, nullable: true })
  last_name!: string | null;

  @ApiPropertyOptional({
    description: 'Absent from the WARDEN identity-only projection',
  })
  current_status?: string;

  @ApiPropertyOptional({
    type: [StudentListEnrollmentRefDto],
    description: 'Absent from the WARDEN identity-only projection',
  })
  student_enrollments?: StudentListEnrollmentRefDto[];

  @ApiPropertyOptional({
    type: [StudentListGuardianLinkDto],
    description: 'Absent from the WARDEN identity-only projection',
  })
  student_guardians?: StudentListGuardianLinkDto[];
}

export class StudentListMetaResponseDto {
  @ApiProperty({
    type: 'integer',
    description: 'Size of the whole matching set',
  })
  total!: number;

  @ApiProperty({ type: 'integer' })
  page!: number;

  @ApiProperty({ type: 'integer' })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({
    description:
      'Mutation-sensitive marker: compare it before replacing a materialised directory',
  })
  snapshotVersion!: string;
}

/** `GET /students`. It carries `success` itself, so the global envelope passes it through. */
export class StudentListResponseDto {
  @ApiProperty({ enum: [true] })
  success!: true;

  @ApiProperty({ type: [StudentListItemResponseDto] })
  data!: StudentListItemResponseDto[];

  @ApiProperty({ type: StudentListMetaResponseDto })
  meta!: StudentListMetaResponseDto;
}

/** `GET /students/stats`: counts over the caller's school and learners. */
export class StudentStatsResponseDto {
  @ApiProperty({ type: 'integer' })
  total!: number;

  @ApiProperty({ type: 'integer' })
  active!: number;

  @ApiProperty({ type: 'integer' })
  suspended!: number;

  @ApiProperty({
    type: 'integer',
    description: 'Created since the start of the tenant-local month',
  })
  newThisMonth!: number;

  @ApiProperty({ type: 'integer', description: 'total - active - suspended' })
  inactive!: number;
}

/** `GET /students/count`. */
export class StudentCountResponseDto {
  @ApiProperty({ type: 'integer' })
  count!: number;
}

export class StudentDetailGuardianRefDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  user_id!: string | null;

  @ApiProperty()
  first_name!: string;

  @ApiProperty({ type: String, nullable: true })
  last_name!: string | null;

  @ApiProperty()
  phone_primary!: string;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;
}

export class StudentDetailGuardianLinkDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  relationship!: string;

  @ApiProperty()
  is_primary_contact!: boolean;

  @ApiProperty({ type: StudentDetailGuardianRefDto })
  guardians!: StudentDetailGuardianRefDto;
}

/** `GET /students/{id}` (STUDENT_DETAIL_SELECT; legacy `notes` is never returned). */
export class StudentDetailResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty()
  admission_number!: string;

  @ApiProperty()
  first_name!: string;

  @ApiProperty({ type: String, nullable: true })
  middle_name!: string | null;

  @ApiProperty({ type: String, nullable: true })
  last_name!: string | null;

  @ApiProperty({ type: String, nullable: true })
  preferred_name!: string | null;

  @ApiProperty({ format: 'date-time' })
  date_of_birth!: string;

  @ApiProperty()
  gender!: string;

  @ApiProperty({ type: String, nullable: true })
  nationality!: string | null;

  @ApiProperty({ type: String, nullable: true })
  national_id!: string | null;

  @ApiProperty({ type: String, nullable: true })
  photo_url!: string | null;

  @ApiProperty()
  current_status!: string;

  @ApiProperty({ format: 'date-time' })
  enrollment_date!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  graduation_date!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  withdrawal_date!: string | null;

  @ApiProperty({ type: String, nullable: true })
  withdrawal_reason!: string | null;

  @ApiProperty({ type: String, nullable: true })
  special_needs!: string | null;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ format: 'date-time' })
  updated_at!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  deleted_at!: string | null;

  @ApiProperty({ type: String, nullable: true })
  guardian_email!: string | null;

  @ApiProperty({ type: String, nullable: true })
  guardian_name!: string | null;

  @ApiProperty({ type: String, nullable: true })
  guardian_phone!: string | null;

  @ApiProperty({ type: String, nullable: true })
  guardian_relationship!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  profile_id!: string | null;

  @ApiProperty({ type: [StudentDetailGuardianLinkDto] })
  student_guardians!: StudentDetailGuardianLinkDto[];

  @ApiProperty({
    type: 'array',
    items: { type: 'object', additionalProperties: true },
    description:
      'Live enrolment rows, each with its class section and class (all columns)',
  })
  student_enrollments!: Record<string, unknown>[];
}
