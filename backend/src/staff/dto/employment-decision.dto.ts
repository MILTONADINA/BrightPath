import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateNested,
} from 'class-validator';
import {
  EMPLOYMENT_DECISION_GATES,
  EMPLOYMENT_DECISION_KINDS,
  EMPLOYMENT_RESPONSE_KINDS,
  type EmploymentDecisionKind,
  type EmploymentResponseKind,
} from '../employment-decision.rules';

const JURISDICTION = /^[A-Z]{2}(-[A-Z0-9]{1,6})?$/;

/** One required review the decider attests as resolved, by opaque reference. */
export class EmploymentDecisionReviewDto {
  @ApiProperty({
    description: 'Review kind named by the published decision policy',
    example: 'legal',
  })
  @Matches(/^[a-z][a-z0-9_]{0,39}$/)
  review_kind!: string;

  @ApiProperty({
    description: 'Reference to the resolved review record',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  review_ref!: string;
}

/**
 * Commit a high-impact decision (feature-16 FR-006). The kind is chosen by the human
 * decider. The body has no finding category, complaint category, score or cost field:
 * none of them may select a decision. Whitelisted validation rejects them.
 */
export class EmploymentDecisionCommitDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay returns the same decision',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: EMPLOYMENT_DECISION_KINDS })
  @IsIn(EMPLOYMENT_DECISION_KINDS)
  decision_kind!: EmploymentDecisionKind;

  @ApiPropertyOptional({
    description: 'Finding the sanction or dismissal rests on',
  })
  @IsOptional()
  @IsUUID()
  finding_id?: string;

  @ApiPropertyOptional({
    description: 'Redundancy proposal a redundancy decision rests on',
  })
  @IsOptional()
  @IsUUID()
  redundancy_proposal_id?: string;

  @ApiProperty({
    description: 'Jurisdiction of the decision policy, e.g. KE or NG-LA',
    example: 'KE',
  })
  @Matches(JURISDICTION)
  jurisdiction!: string;

  @ApiProperty({
    description: 'Reference to the written reasons (no reasons text)',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  reasons_ref!: string;

  @ApiProperty({
    description: 'When the decision takes effect (ISO 8601 timestamp)',
  })
  @IsISO8601({ strict: true })
  effective_at!: string;

  @ApiPropertyOptional({ type: [EmploymentDecisionReviewDto], maxItems: 20 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => EmploymentDecisionReviewDto)
  reviews?: EmploymentDecisionReviewDto[];
}

/** The subject employee's own response or accommodation request on one matter. */
export class EmploymentResponseSubmitDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay returns the same response',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: EMPLOYMENT_RESPONSE_KINDS })
  @IsIn(EMPLOYMENT_RESPONSE_KINDS)
  response_kind!: EmploymentResponseKind;

  @ApiPropertyOptional({ description: 'Finding the response concerns' })
  @IsOptional()
  @IsUUID()
  finding_id?: string;

  @ApiPropertyOptional({
    description: 'Redundancy proposal the response concerns',
  })
  @IsOptional()
  @IsUUID()
  redundancy_proposal_id?: string;

  @ApiProperty({
    description: 'Reference to the response record (no response text)',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  response_ref!: string;
}

/** A human-recorded waiver of the response step, only where the policy defines one. */
export class EmploymentResponseWaiverDto {
  @ApiProperty({
    description: 'Client-generated intent id; a replay returns the same waiver',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({ description: 'Finding whose response step is waived' })
  @IsOptional()
  @IsUUID()
  finding_id?: string;

  @ApiPropertyOptional({
    description: 'Redundancy proposal whose response step is waived',
  })
  @IsOptional()
  @IsUUID()
  redundancy_proposal_id?: string;

  @ApiProperty({
    description: 'Jurisdiction of the decision policy',
    example: 'KE',
  })
  @Matches(JURISDICTION)
  jurisdiction!: string;

  @ApiProperty({
    description: 'Reference to the recorded waiver reason',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  reason_ref!: string;
}

/** Stored decision row (response schema). */
export class EmploymentDecisionRecordDto {
  @ApiProperty() id!: string;
  @ApiProperty() staff_id!: string;
  @ApiProperty() organization_id!: string;
  @ApiProperty({ enum: EMPLOYMENT_DECISION_KINDS }) decision_kind!: string;
  @ApiProperty({ nullable: true, type: String }) complaint_id!: string | null;
  @ApiProperty({ nullable: true, type: String }) finding_id!: string | null;
  @ApiProperty({ nullable: true, type: String }) redundancy_proposal_id!:
    string | null;
  @ApiProperty({ nullable: true, type: String }) response_id!: string | null;
  @ApiProperty({ nullable: true, type: String }) waiver_id!: string | null;
  @ApiProperty() policy_version_id!: string;
  @ApiProperty() reasons_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' }) effective_at!: Date;
  @ApiProperty() decided_by!: string;
}

export class EmploymentDecisionEffectDto {
  @ApiProperty({ enum: [false] }) employmentEnded!: false;
  @ApiProperty({ enum: [false] }) transitionRecorded!: false;
  @ApiProperty({ enum: [false] }) payrollWrite!: false;
}

export class EmploymentDecisionCommitResultDto {
  @ApiProperty({ type: EmploymentDecisionRecordDto })
  decision!: EmploymentDecisionRecordDto;
  @ApiProperty({ type: EmploymentDecisionEffectDto })
  effect!: EmploymentDecisionEffectDto;
}

/** 422 body detail: the unmet gates. */
export class EmploymentDecisionMissingGatesDto {
  @ApiProperty({ enum: EMPLOYMENT_DECISION_GATES, isArray: true })
  missing_gates!: string[];
}

export class EmploymentResponseRecordDto {
  @ApiProperty() id!: string;
  @ApiProperty() staff_id!: string;
  @ApiProperty({ enum: EMPLOYMENT_RESPONSE_KINDS }) response_kind!: string;
  @ApiProperty({ nullable: true, type: String }) finding_id!: string | null;
  @ApiProperty({ nullable: true, type: String }) redundancy_proposal_id!:
    string | null;
  @ApiProperty({ type: String, format: 'date-time' }) received_at!: Date;
}

export class EmploymentResponseWaiverRecordDto {
  @ApiProperty() id!: string;
  @ApiProperty() staff_id!: string;
  @ApiProperty({ nullable: true, type: String }) finding_id!: string | null;
  @ApiProperty({ nullable: true, type: String }) redundancy_proposal_id!:
    string | null;
  @ApiProperty() policy_version_id!: string;
  @ApiProperty() waived_by!: string;
}
