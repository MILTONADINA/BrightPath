import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Matches, Max, Min } from 'class-validator';

/** Local calendar date, YYYY-MM-DD (never a timestamp, so no UTC shift). */
const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** An attendance projection always names its period (FR-013). */
export class RecordBoundariesAttendanceProjectionQueryDto {
  @ApiProperty({ example: '2026-09-01', pattern: LOCAL_DATE.source })
  @Matches(LOCAL_DATE)
  from!: string;

  @ApiProperty({ example: '2026-11-30', pattern: LOCAL_DATE.source })
  @Matches(LOCAL_DATE)
  to!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Last id of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class RecordBoundariesAttendancePolicyVersionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() versionNo!: number;
}

export class RecordBoundariesAttendancePeriodDto {
  @ApiProperty({ type: String, format: 'date', nullable: true }) from!:
    string | null;
  @ApiProperty({ type: String, format: 'date', nullable: true }) to!:
    string | null;
}

/** The labelled projection of FR-013/FR-014. */
export class RecordBoundariesAttendanceProjectionDto {
  @ApiProperty() present!: number;
  @ApiProperty() absent!: number;
  @ApiProperty() late!: number;
  @ApiProperty() excused!: number;
  @ApiProperty({ description: 'Counted (marked) learner-session marks' })
  total!: number;
  @ApiProperty({ description: 'PRESENT marks' }) numerator!: number;
  @ApiProperty({
    description: 'Marked learner-session marks; UNMARKED excluded',
  })
  denominator!: number;
  @ApiProperty({ description: 'UNMARKED marks, excluded and never absence' })
  exclusions!: number;
  @ApiProperty({ enum: ['UNMARKED'] }) exclusionBasis!: string;
  @ApiProperty({
    description: 'Legacy numeric rate; read labelledRate instead',
  })
  attendanceRate!: number;
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Null without a denominator or bound policy',
  })
  labelledRate!: number | null;
  @ApiProperty({
    enum: ['COMPUTED', 'NO_MARKED_ENTRIES', 'POLICY_UNPUBLISHED'],
  })
  rateState!: string;
  @ApiProperty({ enum: ['PRESENT_OVER_COUNTED_MARKS'] }) rateBasis!: string;
  @ApiProperty({ type: RecordBoundariesAttendancePeriodDto })
  period!: RecordBoundariesAttendancePeriodDto;
  @ApiProperty({ description: 'Tenant IANA timezone of the local dates' })
  timezone!: string;
  @ApiProperty({
    type: RecordBoundariesAttendancePolicyVersionDto,
    nullable: true,
  })
  policyVersion!: RecordBoundariesAttendancePolicyVersionDto | null;
  @ApiProperty({
    enum: ['BOUND', 'POLICY_UNPUBLISHED', 'POLICY_SCOPE_UNRESOLVED'],
  })
  policyState!: string;
  @ApiProperty({ enum: ['COMPLETE', 'INCOMPLETE'] }) completeness!: string;
  @ApiProperty({ type: [String] }) incompleteReasons!: string[];
  @ApiProperty({ enum: ['PER_LEARNER_SESSION_MARK'] })
  sessionAggregation!: string;
  @ApiProperty({ enum: ['EXCLUDED_NOT_ABSENT'] }) unmarkedTreatment!: string;
  @ApiProperty({ enum: ['POLICY_UNDEFINED'] }) excusedTreatment!: string;
  @ApiProperty({ enum: ['COUNTED_IN_DENOMINATOR_NOT_NUMERATOR'] })
  excusedAppliedBasis!: string;
  @ApiProperty({ enum: ['UNAVAILABLE'] }) weightedCredit!: string;
  @ApiProperty({ enum: ['UNAVAILABLE'] }) accommodation!: string;
  @ApiProperty({
    enum: ['NONE'],
    description: 'No truancy, conduct, risk or progression decision is derived',
  })
  decisionUse!: string;
}

/** One course (cohort) percentage of one learner (FR-015). */
export class RecordBoundariesAttendanceCourseProjectionDto {
  @ApiProperty({ format: 'uuid', description: 'classes.id of the cohort' })
  cohort_id!: string;
  @ApiProperty() cohort_name!: string;
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'sha256 of the exact commits and corrections read; null when none',
  })
  source_version!: string | null;
  @ApiProperty() committed_sessions!: number;
  @ApiProperty({
    description: 'Rostered sessions in the period not yet committed',
  })
  uncommitted_sessions!: number;
  @ApiProperty({ type: RecordBoundariesAttendanceProjectionDto })
  projection!: RecordBoundariesAttendanceProjectionDto;
}

/**
 * A page of course projections. `warnings` is present only when the
 * warning-display capability is approved and a reasoned warning exists
 * (FR-015); neither holds today, so the key is omitted.
 */
export class RecordBoundariesAttendanceCourseProjectionPageDto {
  @ApiProperty({ type: [RecordBoundariesAttendanceCourseProjectionDto] })
  items!: RecordBoundariesAttendanceCourseProjectionDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ type: RecordBoundariesAttendancePeriodDto })
  period!: RecordBoundariesAttendancePeriodDto;
  @ApiProperty() timezone!: string;
  @ApiProperty({
    type: RecordBoundariesAttendancePolicyVersionDto,
    nullable: true,
  })
  policy_version!: RecordBoundariesAttendancePolicyVersionDto | null;
  @ApiProperty({ enum: ['NONE'] }) decision_use!: string;
}
