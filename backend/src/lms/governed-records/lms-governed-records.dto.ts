import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { OFFLINE_QUIZ_PROOF_KINDS } from '../../common/graph-lms-offline-experience-policy-helper';
import { GOVERNED } from './lms-governed-records.contract';

const HOLD = GOVERNED['discussion-holds'].actions;
const PLAN = GOVERNED['discussion-retention'].actions;
const PROOF = GOVERNED['offline-quiz-proofs'].actions;
const ITEM_KINDS = ['contribution', 'safeguarding_evidence'];
/** A request bound, not a retention value. */
export const MAX_PLAN_ITEMS = 100;

export class LmsGovernedSchoolDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() schoolId!: string;
}

export class LmsGovernedRecordsQueryDto extends LmsGovernedSchoolDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  chainId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class LmsGovernedContributionsQueryDto extends LmsGovernedSchoolDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

class GovernedDraftDto extends LmsGovernedSchoolDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(200) intentId!: string;

  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(2147483646)
  baseVersion!: number;

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(500) reason!: string;
}

export class LmsHoldDraftDto extends GovernedDraftDto {
  @ApiProperty({ enum: HOLD }) @IsIn(HOLD) action!: (typeof HOLD)[number];
  @ApiProperty({ format: 'uuid' }) @IsUUID() contributionId!: string;
}

export class LmsPlanItemDto {
  @ApiProperty({ enum: ITEM_KINDS }) @IsIn(ITEM_KINDS) kind!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() contributionId!: string;
}

export class LmsRetentionPlanDraftDto extends GovernedDraftDto {
  @ApiProperty({ enum: PLAN }) @IsIn(PLAN) action!: (typeof PLAN)[number];

  @ApiPropertyOptional({ format: 'uuid', description: 'Absent for a new plan' })
  @IsOptional()
  @IsUUID()
  planKey?: string;

  /** The school's or counsel's policy reference. No period is stored here. */
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(200) policyRef!: string;

  @ApiProperty({ type: [LmsPlanItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_PLAN_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => LmsPlanItemDto)
  items!: LmsPlanItemDto[];
}

export class LmsQuizProofDraftDto extends GovernedDraftDto {
  @ApiProperty({ enum: PROOF }) @IsIn(PROOF) action!: (typeof PROOF)[number];

  @ApiProperty({ enum: OFFLINE_QUIZ_PROOF_KINDS })
  @IsIn(OFFLINE_QUIZ_PROOF_KINDS)
  proofKind!: string;

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(128) receiptRef!: string;
}

export class LmsGovernedPublishDto extends LmsGovernedSchoolDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(200) intentId!: string;

  @ApiProperty({ minimum: 1, description: 'The version that was read' })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  version!: number;
}

export class LmsGovernedRecordViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() chainId!: string;
  @ApiProperty() version!: number;
  @ApiProperty() stage!: string;
  @ApiProperty() action!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() drafterId!: string;
  @ApiProperty({ type: String, nullable: true }) publisherId!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt!: Date;
  @ApiPropertyOptional() contributionId?: string;
  @ApiPropertyOptional() planKey?: string;
  @ApiPropertyOptional() policyRef?: string;
  @ApiPropertyOptional({ type: [LmsPlanItemDto] }) items?: LmsPlanItemDto[];
  @ApiPropertyOptional() profileId?: string;
  @ApiPropertyOptional() proofKind?: string;
  @ApiPropertyOptional() receiptRef?: string;
}

export class LmsGovernedRecordRowDto extends LmsGovernedRecordViewDto {
  @ApiProperty() inForce!: boolean;
  @ApiProperty() publishable!: boolean;
  @ApiProperty({ type: [String] }) subjects!: string[];
}

export class LmsGovernedRecordPageDto {
  @ApiProperty({ type: [LmsGovernedRecordRowDto] })
  items!: LmsGovernedRecordRowDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: String, nullable: true }) nextAfter!: string | null;
}

export class LmsContributionChoiceDto {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
}

export class LmsContributionPageDto {
  @ApiProperty({ type: [LmsContributionChoiceDto] })
  items!: LmsContributionChoiceDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: String, nullable: true }) nextAfter!: string | null;
}
