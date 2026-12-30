import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  DECISION_STATES,
  type DecisionState,
} from '../tertiary-attendance-signal-decision.helper';
import { TertiaryAttendanceCaptureRemarkViewDto } from './capture-remark.dto';
import {
  TERTIARY_ATTENDANCE_INTENT_ID,
  TertiaryAttendanceCaptureTimeDto,
} from './capture-signal.dto';

/**
 * States a deliberate decision may set. `unmarked` is the explicit default every
 * learner starts in; it is never committed or restored by a decision (open question
 * recorded in the stage notes), so it is not accepted here.
 */
export const TERTIARY_ATTENDANCE_COMMITTABLE_STATES = DECISION_STATES.filter(
  (s): s is Exclude<DecisionState, 'unmarked'> => s !== 'unmarked',
);

/** FR-006: commit one deliberate decision against exact roster, policy and base versions. */
export class TertiaryAttendanceCaptureRecordDto {
  @ApiProperty({
    format: 'uuid',
    description: 'ADR-006 leaf school of the session',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ enum: TERTIARY_ATTENDANCE_COMMITTABLE_STATES })
  @IsIn(TERTIARY_ATTENDANCE_COMMITTABLE_STATES)
  state!: Exclude<DecisionState, 'unmarked'>;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'Aggregate base version the lecturer saw',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'Roster version stamped on the opened roster',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  roster_version!: number;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'Attendance policy version stamped on the roster',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  policy_version!: number;

  @ApiProperty({
    format: 'date-time',
    description:
      'Device-claimed capture instant; provenance only. Receipt time is server-set and must not be sent.',
  })
  @IsISO8601({ strict: true })
  captured_at!: string;

  /**
   * Declared only so a client that substitutes its own clock for receipt time gets the
   * typed FR-006 rejection (TERTIARY_ATTENDANCE_SIGNAL_REJECTED, reason
   * client_receipt_time) instead of a generic whitelist error. Any value is refused.
   */
  @ApiPropertyOptional({
    type: String,
    description:
      'MUST be absent. Receipt time is server-set; any value is rejected (client_receipt_time).',
    deprecated: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  received_at?: string;

  @ApiProperty({ pattern: TERTIARY_ATTENDANCE_INTENT_ID.source })
  @Matches(TERTIARY_ATTENDANCE_INTENT_ID)
  intent_id!: string;
}

/** FR-007: a correction appends a superseding version and always carries a reason. */
export class TertiaryAttendanceCaptureCorrectionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'ADR-006 leaf school of the record',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: TERTIARY_ATTENDANCE_COMMITTABLE_STATES })
  @IsIn(TERTIARY_ATTENDANCE_COMMITTABLE_STATES)
  state!: Exclude<DecisionState, 'unmarked'>;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Record version being superseded',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({
    maxLength: 500,
    description: 'Mandatory, attributable correction reason',
  })
  @IsString()
  @Matches(/\S/, { message: 'reason must not be blank' })
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ pattern: TERTIARY_ATTENDANCE_INTENT_ID.source })
  @Matches(TERTIARY_ATTENDANCE_INTENT_ID)
  intent_id!: string;
}

export class TertiaryAttendanceCaptureRecordResultDto {
  @ApiProperty({ format: 'uuid' })
  record_id!: string;

  @ApiProperty({ format: 'uuid' })
  session_id!: string;

  @ApiProperty({ format: 'uuid' })
  learner_id!: string;

  @ApiProperty({ enum: DECISION_STATES })
  state!: DecisionState;

  @ApiProperty({
    minimum: 1,
    description: 'Record version (corrections append)',
  })
  version!: number;

  @ApiProperty({ description: 'Aggregate base version after this write' })
  aggregate_base_version!: number;

  @ApiProperty()
  roster_version!: number;

  @ApiProperty()
  policy_version!: number;

  @ApiProperty()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Attributable decider of this version',
  })
  decided_by!: string;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Version this one supersedes',
  })
  supersedes_version!: number | null;

  @ApiProperty({ type: String, nullable: true })
  correction_reason!: string | null;

  @ApiProperty({ type: TertiaryAttendanceCaptureTimeDto })
  capture_time!: TertiaryAttendanceCaptureTimeDto;

  @ApiProperty({
    type: TertiaryAttendanceCaptureRemarkViewDto,
    nullable: true,
    description:
      'Null when absent or when the viewer may not read its purpose class',
  })
  remark!: TertiaryAttendanceCaptureRemarkViewDto | null;
}
