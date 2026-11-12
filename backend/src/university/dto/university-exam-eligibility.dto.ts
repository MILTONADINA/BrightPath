import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  ELIGIBILITY_RULE_REFS,
  RESTRICTION_SCOPE,
  type EligibilityRuleRef,
} from '../university-exam-eligibility.helper';

/** POST /university/exams/eligibility-policies (FR-014). */
export class RecordEligibilityPolicyDto {
  @ApiProperty({
    description:
      'Latest policy version the caller read (0 when none exists); a stale value is refused',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Max(100000)
  expected_version!: number;

  @ApiProperty({
    description:
      'Decision kinds the policy references. No numeric threshold or debt bar is accepted.',
    enum: ELIGIBILITY_RULE_REFS,
    isArray: true,
  })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(ELIGIBILITY_RULE_REFS.length)
  @IsIn(ELIGIBILITY_RULE_REFS, { each: true })
  rule_refs!: EligibilityRuleRef[];

  @ApiProperty({ description: 'Notice shown to learners', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  notice_text!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** POST /university/exams/registrations/:id/restrictions (FR-014). */
export class RecordExamRestrictionDto {
  @ApiProperty({
    description: 'Least-impact scope; only the exam sitting is restricted',
    enum: [RESTRICTION_SCOPE],
  })
  @IsIn([RESTRICTION_SCOPE])
  scope!: typeof RESTRICTION_SCOPE;

  @ApiProperty({ description: 'Notice given to the learner', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  notice_text!: string;

  @ApiProperty({
    description: 'Reference of the separate service-restriction approval',
    maxLength: 120,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  approval_ref!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** POST /university/exams/restrictions/:id/appeals (FR-014). */
export class AppealExamRestrictionDto {
  @ApiProperty({ description: 'Grounds of the appeal', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  appeal_reason!: string;

  @ApiProperty({ description: 'Client idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}
