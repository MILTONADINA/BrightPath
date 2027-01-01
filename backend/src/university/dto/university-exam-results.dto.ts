import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

/** PUT /university/exams/results/policy (FR-017 institution policy version). */
export class ConfigureGradingPolicyDto {
  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Policy version, strictly next',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  policy_version!: number;

  @ApiProperty({ description: 'Unmoderated marks may not publish when true' })
  @IsBoolean()
  moderation_required!: boolean;

  @ApiProperty({
    description: 'Board approval is always required to publish (must be true)',
  })
  @IsBoolean()
  board_approval_required!: boolean;

  @ApiProperty({
    description: 'Board approver must differ from the moderator when true',
  })
  @IsBoolean()
  separation_required!: boolean;

  @ApiPropertyOptional({
    example: '50.00',
    description:
      'Lowest passing mark. Without one, no published result counts as passed',
  })
  @IsOptional()
  @IsString()
  @Matches(/^(100(\.0{1,2})?|[0-9]{1,2}(\.[0-9]{1,2})?)$/)
  pass_mark?: string;
}

/** POST /university/exams/results/marks (FR-017 versioned mark entry). */
export class EnterResultMarkDto {
  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Approved exam registration' })
  @IsUUID()
  registration_id!: string;

  @ApiProperty({
    example: '72.50',
    description: 'Mark from 0 to 100 with at most two decimal places',
  })
  @IsString()
  @Matches(/^(100(\.0{1,2})?|[0-9]{1,2}(\.[0-9]{1,2})?)$/)
  mark!: string;

  @ApiProperty({ description: 'Rubric reference bound to this mark' })
  @IsString()
  @Length(1, 200)
  rubric_ref!: string;

  @ApiProperty({ description: 'Exact examined version reference' })
  @IsString()
  @Length(1, 200)
  examined_version_ref!: string;
}

/** POST /university/exams/results/marks/:markId/{moderation|board} (FR-017). */
export class ApproveResultMarkDto {
  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    enum: ['clear'],
    description: 'Actor attests no conflict with the script or learner',
  })
  @IsIn(['clear'])
  conflict_check!: 'clear';
}

/** POST /university/exams/results/marks/:markId/publish (FR-017 publication). */
export class PublishResultDto {
  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** POST /university/exams/results/versions/:id/corrections (FR-017 correction). */
export class CorrectResultDto {
  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Moderated and board-approved replacement mark',
  })
  @IsUUID()
  mark_id!: string;

  @ApiProperty({ description: 'Why the published result is superseded' })
  @IsString()
  @Length(1, 500)
  correction_reason!: string;

  @ApiProperty({ description: 'Exact transcript source reference' })
  @IsString()
  @Length(1, 200)
  transcript_source_ref!: string;

  @ApiProperty({ description: 'Exact GPA source reference' })
  @IsString()
  @Length(1, 200)
  gpa_source_ref!: string;
}

/** POST /university/exams/results/versions/:id/decisions (FR-017 decision). */
export class RecordResultDecisionDto {
  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['supplementary', 'retake', 'deferred'] })
  @IsIn(['supplementary', 'retake', 'deferred'])
  decision_kind!: 'supplementary' | 'retake' | 'deferred';

  @ApiProperty({ description: 'Reason retained with the decision' })
  @IsString()
  @Length(1, 500)
  reason!: string;

  @ApiProperty({ description: 'Reference to the notice issued to the learner' })
  @IsString()
  @Length(1, 200)
  notice_ref!: string;
}
