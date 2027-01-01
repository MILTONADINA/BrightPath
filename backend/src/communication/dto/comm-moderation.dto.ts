import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { RECIPIENT_LINK_PURPOSES } from './comm-recipient-link.dto';

export const COMM_MODERATION_TRIAGE_OUTCOMES = ['accept', 'decline'] as const;
export const COMM_MODERATION_FINDINGS = ['violation', 'no_violation'] as const;
export const COMM_MODERATION_APPEAL_OUTCOMES = [
  'upheld',
  'overturned',
] as const;

class CommModerationReasonedStepDto {
  @ApiProperty({ description: 'Idempotency key for this step', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Plain-language reasons recorded with the step',
    maxLength: 1000,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  reasons!: string;
}

export class CommModerationTriageDto extends CommModerationReasonedStepDto {
  @ApiProperty({ enum: COMM_MODERATION_TRIAGE_OUTCOMES })
  @IsIn(COMM_MODERATION_TRIAGE_OUTCOMES)
  outcome!: (typeof COMM_MODERATION_TRIAGE_OUTCOMES)[number];
}

export class CommModerationDecisionDto extends CommModerationReasonedStepDto {
  @ApiProperty({ enum: COMM_MODERATION_FINDINGS })
  @IsIn(COMM_MODERATION_FINDINGS)
  outcome!: (typeof COMM_MODERATION_FINDINGS)[number];
}

export class CommModerationAppealDto extends CommModerationReasonedStepDto {}

export class CommModerationAppealOutcomeDto extends CommModerationReasonedStepDto {
  @ApiProperty({
    description:
      'The sequence number of the last step the reviewer read; a case that changed since is refused',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  reviewed_version!: number;

  @ApiProperty({ enum: COMM_MODERATION_APPEAL_OUTCOMES })
  @IsIn(COMM_MODERATION_APPEAL_OUTCOMES)
  outcome!: (typeof COMM_MODERATION_APPEAL_OUTCOMES)[number];

  @ApiPropertyOptional({
    type: [String],
    maxItems: 20,
    description:
      'Message versions this outcome names. On an upheld appeal, a restoration restores only the most recent of them (BP-BLUEPRINT-0296-R02-AC-001).',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  named_version_ids?: string[];
}

export class CommModerationStepResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() seq!: number;
  @ApiProperty() kind!: string;
  @ApiProperty() outcome!: string;
  @ApiProperty() reasons!: string;
  @ApiProperty() created_at!: Date;
}

export class CommModerationCaseResponseDto {
  @ApiProperty({ format: 'uuid' }) report_id!: string;
  @ApiProperty() state!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty() reason_code!: string;
  @ApiProperty({
    description:
      'Digest of the reported content; the content itself is not returned',
  })
  evidence_digest!: string;
  @ApiProperty({ type: [CommModerationStepResponseDto] })
  steps!: CommModerationStepResponseDto[];
}

/**
 * features/feature-09 FR-010. The scope a restriction may take, derived from the case
 * target: the reported message, or sending in its conversation. Broader scopes are not
 * specified and are not offered (open question recorded).
 */
export const COMM_MODERATION_RESTRICTION_SCOPES = [
  'message',
  'conversation_send',
] as const;
/** Upper bound of a restriction's duration in hours (one year; open question). */
export const COMM_MODERATION_RESTRICTION_MAX_HOURS = 8760;

export class CommModerationRestrictDto extends CommModerationReasonedStepDto {
  @ApiProperty({
    description:
      'The sequence number of the last step the reviewer read; a case that changed since is refused',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  reviewed_version!: number;

  @ApiProperty({ enum: COMM_MODERATION_RESTRICTION_SCOPES })
  @IsIn(COMM_MODERATION_RESTRICTION_SCOPES)
  scope!: (typeof COMM_MODERATION_RESTRICTION_SCOPES)[number];

  @ApiProperty({
    description: 'Duration of the restriction in hours; it expires after this',
    minimum: 1,
    maximum: COMM_MODERATION_RESTRICTION_MAX_HOURS,
  })
  @IsInt()
  @Min(1)
  @Max(COMM_MODERATION_RESTRICTION_MAX_HOURS)
  duration_hours!: number;

  @ApiProperty({
    description: 'Conditions the restricted party must meet, in plain language',
    maxLength: 1000,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  conditions!: string;

  @ApiProperty({
    description:
      'Notice to the restricted party: what is restricted, why, for how long and how to appeal',
    maxLength: 1000,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  notice!: string;
}

/** features/feature-09 FR-009. The kinds of remedy a restoration may record. */
export const COMM_MODERATION_REMEDY_KINDS = [
  'participant_access',
  'message_visibility',
  'file_access',
  'recipient_relationship',
  'message_version',
] as const;
export type CommModerationRemedyKind =
  (typeof COMM_MODERATION_REMEDY_KINDS)[number];

/** Recorded result of one remedy; revoked access is never recreated. */
export const COMM_MODERATION_REMEDY_RESULTS = [
  'restored',
  'not_restored_access_revoked',
  'not_restored_not_in_case',
  'not_restored_version_not_named',
] as const;
export type CommModerationRemedyResult =
  (typeof COMM_MODERATION_REMEDY_RESULTS)[number];

export class CommModerationRemedyDto {
  @ApiProperty({ enum: COMM_MODERATION_REMEDY_KINDS })
  @IsIn(COMM_MODERATION_REMEDY_KINDS)
  kind!: CommModerationRemedyKind;

  @ApiProperty({
    description:
      'participant_access: the restricted party; message_visibility: a recipient user; file_access: a file record; recipient_relationship: a relationship id; message_version: a version of the reported message',
    format: 'uuid',
  })
  @IsUUID()
  target_ref!: string;

  @ApiPropertyOptional({
    enum: RECIPIENT_LINK_PURPOSES,
    nullable: true,
    description: 'Required for recipient_relationship: the purpose rechecked',
  })
  @ValidateIf(
    (o: CommModerationRemedyDto) => o.kind === 'recipient_relationship',
  )
  @IsIn(RECIPIENT_LINK_PURPOSES)
  purpose?: (typeof RECIPIENT_LINK_PURPOSES)[number] | null;
}

export class CommModerationRestoreDto extends CommModerationReasonedStepDto {
  @ApiProperty({ type: [CommModerationRemedyDto], minItems: 1, maxItems: 20 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CommModerationRemedyDto)
  remedies!: CommModerationRemedyDto[];
}

export class CommModerationRestrictionItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: COMM_MODERATION_RESTRICTION_SCOPES }) scope!: string;
  @ApiProperty() conditions!: string;
  @ApiProperty() notice!: string;
  @ApiProperty() starts_at!: Date;
  @ApiProperty() expires_at!: Date;
  @ApiProperty({ description: 'The restricted party may appeal; always true' })
  appeal_available!: boolean;
}

export class CommModerationRestrictionResponseDto {
  @ApiProperty({ type: CommModerationStepResponseDto })
  step!: CommModerationStepResponseDto;
  @ApiProperty({ type: CommModerationRestrictionItemDto })
  restriction!: CommModerationRestrictionItemDto;
}

export class CommModerationRemedyResultDto {
  @ApiProperty({ enum: COMM_MODERATION_REMEDY_KINDS }) kind!: string;
  @ApiProperty({ format: 'uuid' }) target_ref!: string;
  @ApiProperty({ enum: RECIPIENT_LINK_PURPOSES, nullable: true, type: String })
  purpose!: string | null;
  @ApiProperty({ enum: COMM_MODERATION_REMEDY_RESULTS }) result!: string;
  @ApiProperty() checked_at!: Date;
}

export class CommModerationRestorationResponseDto {
  @ApiProperty({ type: CommModerationStepResponseDto })
  step!: CommModerationStepResponseDto;
  @ApiProperty({ type: [CommModerationRemedyResultDto] })
  remedies!: CommModerationRemedyResultDto[];
}
