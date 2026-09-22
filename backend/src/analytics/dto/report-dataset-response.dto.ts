import { ApiProperty } from '@nestjs/swagger';

export class AttendanceStudentStatDto {
  @ApiProperty({ format: 'uuid' })
  studentId!: string;

  @ApiProperty({ example: 'Amina Kamau' })
  studentName!: string;

  @ApiProperty({ minimum: 0 })
  totalDays!: number;

  @ApiProperty({ minimum: 0 })
  present!: number;

  @ApiProperty({ minimum: 0 })
  absent!: number;

  @ApiProperty({ minimum: 0 })
  late!: number;

  @ApiProperty({
    description: 'Present percentage, fixed to one decimal place',
  })
  rate!: string;
}

export class AttendanceReportResponseDto {
  @ApiProperty({ minimum: 0 })
  totalStudents!: number;

  @ApiProperty({ minimum: 0 })
  totalRecords!: number;

  @ApiProperty({ minimum: 0 })
  presentCount!: number;

  @ApiProperty({ minimum: 0 })
  absentCount!: number;

  @ApiProperty({ minimum: 0 })
  lateCount!: number;

  @ApiProperty({
    description: 'Present percentage, fixed to one decimal place',
  })
  attendanceRate!: string;

  @ApiProperty({ type: () => [AttendanceStudentStatDto] })
  studentStats!: AttendanceStudentStatDto[];

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    description: 'Tenant-verified profile names keyed by profile UUID',
  })
  profileMap!: Record<string, string>;
}

export class ClassPerformanceAssessmentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  term_id!: string | null;

  @ApiProperty({ minimum: 0 })
  max_marks!: number;
}

export class ClassPerformanceGradeDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  percentage!: string | null;

  @ApiProperty()
  marks_obtained!: string;

  @ApiProperty({ minimum: 0 })
  max_marks!: number;

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  assessment_id!: string;

  @ApiProperty({ type: Number, nullable: true, minimum: 0, maximum: 100 })
  score!: number | null;

  @ApiProperty({ type: () => ClassPerformanceAssessmentDto, nullable: true })
  assessments!: ClassPerformanceAssessmentDto | null;
}

export class ClassPerformanceStudentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  profile_id!: string | null;
}

export class ClassPerformanceEnrollmentDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty({ type: () => ClassPerformanceStudentDto })
  students!: ClassPerformanceStudentDto;
}

export class ClassPerformanceReportResponseDto {
  @ApiProperty({ minimum: 0 })
  totalStudents!: number;

  @ApiProperty({
    description: 'Mean grade percentage, fixed to one decimal place',
  })
  avgScore!: string;

  @ApiProperty({
    description: 'Passing grade-row percentage, fixed to one decimal place',
  })
  passRate!: string;

  @ApiProperty({ type: Number, nullable: true })
  highestScore!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  lowestScore!: number | null;

  @ApiProperty({ type: () => [ClassPerformanceGradeDto] })
  grades!: ClassPerformanceGradeDto[];

  @ApiProperty({ type: () => [ClassPerformanceEnrollmentDto] })
  students!: ClassPerformanceEnrollmentDto[];

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    description: 'Tenant-verified profile names keyed by profile UUID',
  })
  profileMap!: Record<string, string>;
}
