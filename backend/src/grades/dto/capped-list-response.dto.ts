import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Keyset envelope meta for the capped grades lists (INV-TRUTH-004 / 022). */
export class CappedListMetaDto {
  @ApiProperty({ description: 'Exact count of rows matching the same filter' })
  total!: number;
  @ApiProperty({ description: 'Page size applied (max 100)' })
  limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class GradesEnrollmentRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) course_id!: string;
  @ApiPropertyOptional() course_name?: string;
  @ApiPropertyOptional() course_code?: string;
  @ApiProperty() credit_hours!: number;
  @ApiPropertyOptional() grade?: string;
  @ApiPropertyOptional() grade_points?: number;
  @ApiProperty() status!: string;
  @ApiProperty({ format: 'date-time' }) enrolled_at!: string;
  @ApiPropertyOptional({ format: 'uuid' })
  academic_period_version_id?: string;
}

export class GradesEnrollmentsPageDto {
  @ApiProperty({ type: [GradesEnrollmentRowDto] })
  data!: GradesEnrollmentRowDto[];
  @ApiProperty({ type: CappedListMetaDto }) meta!: CappedListMetaDto;
}

/** Assessment row as stored (Decimal columns serialise as strings). */
export class GradesAssessmentRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() type!: string;
  @ApiProperty({ type: String, nullable: true }) status!: string | null;
  @ApiProperty({ type: String, nullable: true })
  workflow_status!: string | null;
  @ApiProperty() is_published!: boolean;
  @ApiProperty() max_marks!: number;
  @ApiProperty({ type: String, nullable: true }) weight!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  term_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  class_section_id!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  subject_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  due_date!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class GradesAssessmentsPageDto {
  @ApiProperty({ type: [GradesAssessmentRowDto] })
  data!: GradesAssessmentRowDto[];
  @ApiProperty({ type: CappedListMetaDto }) meta!: CappedListMetaDto;
}

export class GradesWorkflowRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() type!: string;
  @ApiProperty() status!: string;
  @ApiProperty() workflow_status!: string;
  @ApiProperty() is_published!: boolean;
  @ApiProperty() max_marks!: number;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  due_date!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, nullable: true }) subject_name!: string | null;
  @ApiProperty({ type: String, nullable: true }) class_name!: string | null;
  @ApiProperty({ type: String, nullable: true }) term_name!: string | null;
}

export class GradesWorkflowPageDto {
  @ApiProperty({ type: [GradesWorkflowRowDto] })
  data!: GradesWorkflowRowDto[];
  @ApiProperty({ type: CappedListMetaDto }) meta!: CappedListMetaDto;
}

export class GradesLearnerSummaryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() first_name!: string;
  @ApiProperty() last_name!: string;
  @ApiProperty({ type: String, nullable: true })
  admission_number!: string | null;
}

/** Grade row as stored (marks and percentage are Decimal strings). */
export class GradesAssessmentGradeRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) assessment_id!: string;
  @ApiProperty() marks_obtained!: string;
  @ApiProperty() max_marks!: number;
  @ApiProperty({ type: String, nullable: true }) percentage!: string | null;
  @ApiProperty({ type: String, nullable: true }) letter_grade!: string | null;
  @ApiProperty({ type: Number, nullable: true }) points!: number | null;
  @ApiProperty({ type: String, nullable: true }) remarks!: string | null;
  @ApiProperty({ type: GradesLearnerSummaryDto })
  students!: GradesLearnerSummaryDto;
}

export class GradesAssessmentGradesPageDto {
  @ApiProperty({ type: [GradesAssessmentGradeRowDto] })
  data!: GradesAssessmentGradeRowDto[];
  @ApiProperty({ type: CappedListMetaDto }) meta!: CappedListMetaDto;
}
