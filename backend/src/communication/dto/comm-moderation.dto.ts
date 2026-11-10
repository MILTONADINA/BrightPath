import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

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
  @ApiProperty({ enum: COMM_MODERATION_APPEAL_OUTCOMES })
  @IsIn(COMM_MODERATION_APPEAL_OUTCOMES)
  outcome!: (typeof COMM_MODERATION_APPEAL_OUTCOMES)[number];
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
