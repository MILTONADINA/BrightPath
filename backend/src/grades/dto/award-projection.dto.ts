import { IsIn, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import {
  AWARD_RULE_VALUES,
  type AwardRuleValues,
} from '../award-projection.helper';

/**
 * FR-021 / US-90.11: an award rule. Every element is required and closed; an unknown or
 * missing element fails validation (400) and nothing is stored.
 */
export class ActivateAwardRuleDto implements AwardRuleValues {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ maxLength: 100, description: 'Award identifier' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  award_code!: string;

  @ApiProperty({ enum: AWARD_RULE_VALUES.eligibility })
  @IsIn(AWARD_RULE_VALUES.eligibility)
  eligibility!: 'approved_award_decision';

  @ApiProperty({ enum: AWARD_RULE_VALUES.exclusions })
  @IsIn(AWARD_RULE_VALUES.exclusions)
  exclusions!: 'withdrawn_or_pending';

  @ApiProperty({ enum: AWARD_RULE_VALUES.ties })
  @IsIn(AWARD_RULE_VALUES.ties)
  ties!: 'not_ranked';

  @ApiProperty({ enum: AWARD_RULE_VALUES.correction })
  @IsIn(AWARD_RULE_VALUES.correction)
  correction!: 'linked_correction';

  @ApiProperty({ enum: AWARD_RULE_VALUES.consent })
  @IsIn(AWARD_RULE_VALUES.consent)
  consent!: 'granted_required';

  @ApiProperty({ enum: AWARD_RULE_VALUES.audience })
  @IsIn(AWARD_RULE_VALUES.audience)
  audience!: 'issuer_transcript';

  @ApiProperty({ enum: AWARD_RULE_VALUES.publication })
  @IsIn(AWARD_RULE_VALUES.publication)
  publication!: 'on_approved_decision';
}

/** FR-021: derive a recognition projection from the learner's latest award decision. */
export class PublishAwardProjectionDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  award_code!: string;
}
