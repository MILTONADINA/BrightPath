import { ApiProperty } from '@nestjs/swagger';

/** Row shapes of the academic keyset pages, as serialized on the wire. */

class FullNameProfileDto {
  @ApiProperty({ nullable: true, type: String }) full_name!: string | null;
}

class StudentProfileDto {
  @ApiProperty({ type: FullNameProfileDto, nullable: true })
  profiles!: FullNameProfileDto | null;
}

class ProgramNameDto {
  @ApiProperty() program_name!: string;
}

class StaffNameDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: FullNameProfileDto, nullable: true })
  profiles!: FullNameProfileDto | null;
}

export class ProgramEnrollmentRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ nullable: true, type: String })
  registration_number!: string | null;
  @ApiProperty({ type: StudentProfileDto }) students!: StudentProfileDto;
  @ApiProperty({ type: ProgramNameDto }) programs!: ProgramNameDto;
}

export class ResearchProjectRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_program_enrollment_id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ nullable: true, type: String }) abstract!: string | null;
  @ApiProperty() research_type!: string;
  @ApiProperty({ format: 'uuid' }) supervisor_id!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  co_supervisor_id!: string | null;
  @ApiProperty({ nullable: true, type: String }) status!: string | null;
  @ApiProperty({ format: 'date', nullable: true, type: String })
  proposal_date!: string | null;
  @ApiProperty({ format: 'date', nullable: true, type: String })
  submission_date!: string | null;
  @ApiProperty({ format: 'date', nullable: true, type: String })
  defense_date!: string | null;
  @ApiProperty({ format: 'date', nullable: true, type: String })
  approval_date!: string | null;
  @ApiProperty({ nullable: true, type: String }) document_url!: string | null;
  @ApiProperty({ type: [String] }) keywords!: string[];
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
  @ApiProperty({ type: StaffNameDto }) supervisor!: StaffNameDto;
  @ApiProperty({ type: StaffNameDto, nullable: true })
  co_supervisor!: StaffNameDto | null;
  @ApiProperty({ type: ProgramEnrollmentRowDto })
  student_program_enrollments!: ProgramEnrollmentRowDto;
}

export class SubjectOptionGroupRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ nullable: true, type: String }) description!: string | null;
  @ApiProperty() min_selections!: number;
  @ApiProperty() max_selections!: number;
  @ApiProperty({ type: [String] }) applicable_levels!: string[];
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
}

class EnrolledCourseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() course_code!: string;
  @ApiProperty() course_name!: string;
  @ApiProperty({ nullable: true, type: String }) description!: string | null;
  @ApiProperty() credit_hours!: number;
  @ApiProperty({ nullable: true, type: Number }) theory_hours!: number | null;
  @ApiProperty({ nullable: true, type: Number })
  practical_hours!: number | null;
  @ApiProperty() level!: number;
  @ApiProperty() is_elective!: boolean;
  @ApiProperty() is_active!: boolean;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
}

export class StudentCourseEnrollmentRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) course_id!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  semester_id!: string | null;
  @ApiProperty({ format: 'date', nullable: true, type: String })
  enrollment_date!: string | null;
  @ApiProperty({ nullable: true, type: String }) status!: string | null;
  @ApiProperty({ nullable: true, type: String }) grade!: string | null;
  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Decimal serialized as a string',
  })
  credits_earned!: string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  created_at!: string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  updated_at!: string | null;
  @ApiProperty({ type: EnrolledCourseDto }) courses!: EnrolledCourseDto;
}
