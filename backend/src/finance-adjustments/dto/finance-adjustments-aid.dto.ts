import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { LEDGER_CURRENCIES } from '../finance-adjustments-money.helper';
import { MONEY_STRING } from './finance-adjustments-settlement.dto';

const upper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

/** POST /aid/policies (BP-AID-POLICY-001): publish or supersede one policy. */
export class FinanceAdjustmentsAidPolicyDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') intent_id!: string;
  @ApiProperty({ minLength: 3, maxLength: 200 })
  @IsString()
  @Length(3, 200)
  name!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Current policy this version supersedes',
  })
  @IsOptional()
  @IsUUID('4')
  supersedes_id?: string;

  @ApiProperty({
    minLength: 3,
    maxLength: 500,
    description: 'Approved eligibility rules reference',
  })
  @IsString()
  @Length(3, 500)
  eligibility_ref!: string;

  @ApiProperty({
    type: [String],
    description:
      'Inputs that may never decide aid (e.g. model scores, disability)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  @Length(1, 100, { each: true })
  prohibited_proxies!: string[];

  @ApiProperty({
    minLength: 3,
    maxLength: 500,
    description: 'Notice and appeal policy reference',
  })
  @IsString()
  @Length(3, 500)
  appeal_policy_ref!: string;

  @ApiProperty({ minimum: 1, maximum: 365 })
  @IsInt()
  @Min(1)
  @Max(365)
  appeal_window_days!: number;

  @ApiProperty({ enum: LEDGER_CURRENCIES })
  @Transform(upper)
  @IsIn(LEDGER_CURRENCIES)
  currency!: string;
  @ApiProperty({ example: '100000.00' })
  @IsString()
  @Matches(MONEY_STRING)
  budget!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  applications_open_from!: string;
  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  applications_close_at!: string;
}

/** POST /aid/applications (BP-AID-APPLICATION-001): minimum data only. */
export class FinanceAdjustmentsAidApplicationDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') intent_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') policy_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') student_id!: string;

  @ApiProperty({
    type: [String],
    description: 'Opaque evidence file references (one-purpose access)',
  })
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @Length(1, 200, { each: true })
  evidence_refs!: string[];

  @ApiProperty({
    type: [String],
    description: 'Reviewers with a declared conflict (excluded)',
  })
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  conflicted_reviewer_ids!: string[];
}

export const AID_OUTCOMES = ['award', 'decline'] as const;

/** POST /aid/decisions (BP-AID-DECISION-001): one human reasoned decision. */
export class FinanceAdjustmentsAidDecisionDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') intent_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') application_id!: string;
  @ApiProperty({ enum: AID_OUTCOMES })
  @IsIn(AID_OUTCOMES)
  outcome!: (typeof AID_OUTCOMES)[number];
  @ApiProperty({ example: '500.00', description: '0 for decline' })
  @IsString()
  @Matches(MONEY_STRING)
  award!: string;
  @ApiProperty({ minLength: 10, maxLength: 1000 })
  @IsString()
  @Length(10, 1000)
  reason!: string;
  @ApiProperty({
    minLength: 3,
    maxLength: 200,
    description: 'Notice reference sent to the applicant',
  })
  @IsString()
  @Length(3, 200)
  notice_ref!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'The Feature 21 sponsor relationship that funds this award (award outcome only). Without it the award is linked to no sponsor and no sponsor reads its credits',
  })
  @IsOptional()
  @IsUUID('4')
  sponsor_relationship_id?: string;
}

/** POST /aid/decisions/:id/sponsorships (BP-AID-CREDIT-001): link an existing award to its sponsor. */
export class FinanceAdjustmentsAidSponsorLinkDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') intent_id!: string;
  @ApiProperty({
    format: 'uuid',
    description:
      'A live sponsor relationship of the award learner, in the award tenant and school',
  })
  @IsUUID('4')
  sponsor_relationship_id!: string;
}

/** POST /aid/credits (BP-AID-CREDIT-001): one exact credit from an award. */
export class FinanceAdjustmentsAidCreditDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') intent_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') decision_id!: string;
  @ApiProperty({ format: 'uuid', description: 'Obligation (invoice) credited' })
  @IsUUID('4')
  obligation_id!: string;
  @ApiProperty({ example: '250.00' })
  @IsString()
  @Matches(MONEY_STRING)
  amount!: string;
  @ApiProperty({ enum: LEDGER_CURRENCIES })
  @Transform(upper)
  @IsIn(LEDGER_CURRENCIES)
  currency!: string;
}

/** POST /aid/appeals (BP-AID-APPEAL-001). */
export class FinanceAdjustmentsAidAppealDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') intent_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') decision_id!: string;
  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @Length(10, 2000)
  grounds!: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsString({ each: true })
  @Length(1, 200, { each: true })
  evidence_refs!: string[];
}

export const AID_APPEAL_OUTCOMES = ['upheld', 'overturned'] as const;

/** POST /aid/appeals/:id/decide. */
export class FinanceAdjustmentsAidAppealDecisionDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') intent_id!: string;
  @ApiProperty({ enum: AID_APPEAL_OUTCOMES })
  @IsIn(AID_APPEAL_OUTCOMES)
  outcome!: (typeof AID_APPEAL_OUTCOMES)[number];
  @ApiProperty({ minLength: 10, maxLength: 1000 })
  @IsString()
  @Length(10, 1000)
  reason!: string;
}

export class FinanceAdjustmentsAidRecordResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({
    description: 'Record kind',
    enum: [
      'policy',
      'application',
      'decision',
      'credit',
      'appeal',
      'sponsorship',
    ],
  })
  record!: string;
  @ApiProperty() state!: string;
  @ApiProperty() replayed!: boolean;
}
