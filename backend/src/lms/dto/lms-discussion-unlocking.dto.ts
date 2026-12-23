import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { CanonicalId } from '../lms-canonical-id';
import {
  LMS_EVIDENCE_REF_MAX,
  LMS_PAGE_MAX,
  LMS_REASON_MAX,
  LMS_REPLY_BODY_MAX,
  LMS_SAFEGUARDING_NOTE_MAX,
  LMS_TOPIC_BODY_MAX,
} from '../lms-discussion-unlocking.helper';

/** Durable intent carried by every feature-67 mutation. */
export class LmsDiscussionIntentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Durable intent id; a repeat returns the recorded result.',
  })
  @IsUUID()
  intent_id!: string;
}

/** Minimum evidence of a versioned moderation transition. */
export class LmsDiscussionTransitionDto extends LmsDiscussionIntentDto {
  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'The object version the caller acted on.',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({
    maxLength: LMS_REASON_MAX,
    description: 'Reason (minimum evidence).',
  })
  @IsString()
  @Length(1, LMS_REASON_MAX)
  reason!: string;

  @ApiPropertyOptional({
    maxLength: LMS_EVIDENCE_REF_MAX,
    description: 'Opaque reference to supporting evidence.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(LMS_EVIDENCE_REF_MAX)
  evidence_ref?: string;
}

export class LmsDiscussionReportDto extends LmsDiscussionTransitionDto {}
export class LmsDiscussionQuarantineDto extends LmsDiscussionTransitionDto {}
export class LmsDiscussionAppealDto extends LmsDiscussionTransitionDto {}
export class LmsDiscussionPinDto extends LmsDiscussionTransitionDto {}
export class LmsDiscussionEndorseDto extends LmsDiscussionTransitionDto {}

export class LmsDiscussionBlockDto extends LmsDiscussionTransitionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'The thread (topic) the block applies to.',
  })
  @IsUUID()
  topic_id!: string;
}

/** Lock and reopen are separate routes with separate capabilities. */
export class LmsDiscussionLockDto extends LmsDiscussionTransitionDto {}

export class LmsDiscussionEscalateDto extends LmsDiscussionTransitionDto {
  @ApiProperty({
    maxLength: LMS_SAFEGUARDING_NOTE_MAX,
    description: 'Stored only in the sealed safeguarding partition.',
  })
  @IsString()
  @Length(1, LMS_SAFEGUARDING_NOTE_MAX)
  safeguarding_note!: string;
}

export class LmsDiscussionCorrectDto extends LmsDiscussionTransitionDto {
  @ApiProperty({
    maxLength: LMS_REPLY_BODY_MAX,
    description: 'Corrected plain-text body.',
  })
  @IsString()
  @Length(1, LMS_REPLY_BODY_MAX)
  body!: string;
}

export class LmsDiscussionTopicDraftDto extends LmsDiscussionIntentDto {
  @ApiProperty({
    maxLength: LMS_TOPIC_BODY_MAX,
    description: 'Plain-text topic body.',
  })
  @IsString()
  @Length(1, LMS_TOPIC_BODY_MAX)
  body!: string;
}

export class LmsDiscussionPublishDto extends LmsDiscussionIntentDto {
  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;
}

export class LmsDiscussionReplyDto extends LmsDiscussionIntentDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Parent contribution; defaults to the topic root.',
  })
  @IsOptional()
  @IsUUID()
  parent_id?: string;

  @ApiProperty({ maxLength: LMS_REPLY_BODY_MAX })
  @IsString()
  @Length(1, LMS_REPLY_BODY_MAX)
  body!: string;
}

export class LmsDiscussionThreadQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: LMS_PAGE_MAX, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // FR-015 (feature 79): a numeric literal so the DTO inventory proves the
  // page size is <= 100; equals LMS_PAGE_MAX.
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Keyset cursor: created_at of the last row.',
  })
  @IsOptional()
  @IsDateString()
  after_created_at?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor: id of the last row.',
  })
  @IsOptional()
  @IsUUID()
  after_id?: string;
}

export class LmsDiscussionRetentionExecuteDto extends LmsDiscussionIntentDto {}

export class LmsUnlockingEdgeDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Module that is unlocked by the prerequisite.',
  })
  @IsUUID()
  module_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Module that must be completed first.',
  })
  @IsUUID()
  requires_module_id!: string;
}

export class LmsUnlockingGraphDto extends LmsDiscussionIntentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school the graph is configured for.',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'Current graph version (0 when none exists).',
  })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ type: [LmsUnlockingEdgeDto], maxItems: 500 })
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => LmsUnlockingEdgeDto)
  edges!: LmsUnlockingEdgeDto[];
}

export class LmsUnlockingStateQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class LmsUnlockingOverrideDto extends LmsDiscussionIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: ['prerequisite', 'completion'] })
  @IsIn(['prerequisite', 'completion'])
  kind!: 'prerequisite' | 'completion';

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  module_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Learner profile (completion overrides only).',
  })
  @IsOptional()
  @CanonicalId()
  @IsUUID()
  learner_id?: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'The corrected graph or completion-evidence version.',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  corrected_version!: number;

  @ApiPropertyOptional({
    maximum: 2147483647,
    minimum: 1,
    description:
      'Required for completion overrides: the latest completion-evidence version the author saw. A newer one on file refuses the override.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  seen_evidence_version?: number;

  @ApiProperty({ maxLength: LMS_REASON_MAX })
  @IsString()
  @Length(1, LMS_REASON_MAX)
  reason!: string;
}
