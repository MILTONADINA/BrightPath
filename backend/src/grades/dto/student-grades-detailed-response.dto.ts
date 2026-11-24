import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Term row nested under an assessment in the detailed student-grades page. */
export class StudentGradeTermDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() number!: number;
  @ApiProperty({ format: 'date-time' }) start_date!: string;
  @ApiProperty({ format: 'date-time' }) end_date!: string;
  @ApiProperty() is_current!: boolean;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
}

export class StudentGradeSubjectDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() code!: string;
  @ApiPropertyOptional({ nullable: true, type: String }) description!:
    string | null;
  @ApiPropertyOptional({ nullable: true, type: String }) category!:
    string | null;
  @ApiProperty() is_active!: boolean;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
}

export class StudentGradeAssessmentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  term_id!: string | null;
  @ApiProperty() name!: string;
  @ApiProperty() type!: string;
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Decimal(5,2) serialized as a JSON string.',
  })
  weight!: string | null;
  @ApiProperty() max_marks!: number;
  @ApiProperty({
    type: String,
    description: 'Decimal(12,4) serialized as a JSON string.',
  })
  max_marks_exact!: string;
  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  due_date!: string | null;
  @ApiProperty() is_published!: boolean;
  @ApiPropertyOptional({ nullable: true, type: String }) status!: string | null;
  @ApiPropertyOptional({ nullable: true, type: String })
  workflow_status!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  class_section_id!: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  organization_id!: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  course_id!: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  subject_id!: string | null;
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Decimal(5,2) serialized as a JSON string.',
  })
  passing_marks!: string | null;
  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  date!: string | null;
  @ApiPropertyOptional({ nullable: true, type: String }) description!:
    string | null;
  @ApiPropertyOptional({ type: StudentGradeTermDto, nullable: true })
  terms!: StudentGradeTermDto | null;
}

export class StudentGradeDetailedDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) subject_id!: string;
  @ApiProperty({ format: 'uuid' }) assessment_id!: string;
  @ApiProperty({ format: 'uuid' }) class_section_id!: string;
  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    type: String,
    description:
      'FR-016: the school leaf inherited from the grade row’s owning class; null for an unresolved legacy row.',
  })
  organization_id!: string | null;
  @ApiProperty({ format: 'uuid' }) term_id!: string;
  @ApiProperty({
    type: String,
    description: 'Decimal(6,2) serialized as a JSON string.',
  })
  marks_obtained!: string;
  @ApiProperty() max_marks!: number;
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description:
      'FR-006 exact maximum: Decimal(12,4) serialized as a JSON string; null when no exact maximum was recorded.',
  })
  max_marks_exact!: string | null;
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Decimal(5,2) serialized as a JSON string.',
  })
  percentage!: string | null;
  @ApiPropertyOptional({ nullable: true, type: String }) letter_grade!:
    string | null;
  @ApiPropertyOptional({ nullable: true, type: Number }) points!: number | null;
  @ApiPropertyOptional({ nullable: true, type: String }) remarks!:
    string | null;
  @ApiProperty({ format: 'uuid' }) entered_by!: string;
  @ApiProperty({ format: 'date-time' }) entered_at!: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  verified_by!: string | null;
  @ApiPropertyOptional({ nullable: true, type: String, format: 'date-time' })
  verified_at!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ format: 'date-time' }) updated_at!: string;
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    format: 'date-time',
    description: 'Always null: the query excludes soft-deleted grades.',
  })
  deleted_at!: string | null;
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    format: 'date-time',
    description:
      'Always null: withdrawn grades are soft-deleted and the query excludes them.',
  })
  withdrawn_at!: string | null;
  @ApiProperty({ type: StudentGradeSubjectDto })
  subjects!: StudentGradeSubjectDto;
  @ApiProperty({ type: StudentGradeAssessmentDto })
  assessments!: StudentGradeAssessmentDto;
}

/** Offset page carries `page`; keyset page carries `nextCursor`. */
export class StudentGradesDetailedMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty({ minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiPropertyOptional({ minimum: 1, description: 'Offset pagination only.' })
  page?: number;
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'Keyset pagination only; null on the last page.',
  })
  nextCursor?: string | null;
}

export class StudentGradesDetailedResponseDto {
  @ApiProperty({ type: [StudentGradeDetailedDto] })
  data!: StudentGradeDetailedDto[];
  @ApiProperty({ type: StudentGradesDetailedMetaDto })
  meta!: StudentGradesDetailedMetaDto;
}
