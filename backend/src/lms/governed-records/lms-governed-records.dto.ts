import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDate,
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
import { LmsSchoolQueryDto } from '../lms-lifecycle.dto';
import { MAX_PLAN_ITEMS } from './lms-governed-projections.helper';
import { GOVERNED } from './lms-governed-records.contract';
import { historyPageDto } from '../lms-history-page';

const HOLD = GOVERNED['discussion-holds'].actions;
const PLAN = GOVERNED['discussion-retention'].actions;
const PROOF = GOVERNED['offline-quiz-proofs'].actions;

class GovernedDraftDto extends LmsSchoolQueryDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(200) intentId!: string;
  @ApiProperty({ minimum: 0, maximum: 2147483647 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  baseVersion!: number;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(500) reason!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(200) evidenceRef!: string;
}

export class LmsHoldDraftDto extends GovernedDraftDto {
  @ApiProperty({ enum: HOLD }) @IsIn(HOLD) action!: (typeof HOLD)[number];
  @ApiProperty({ format: 'uuid' }) @IsUUID() contributionId!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(200) holdRef!: string;
}

export class LmsPlanItemDto {
  @ApiProperty({ enum: ['contribution', 'safeguarding_evidence'] })
  @IsIn(['contribution', 'safeguarding_evidence'])
  kind!: string;

  @ApiProperty({ format: 'uuid' }) @IsUUID() contributionId!: string;
}

export class LmsRetentionPlanDraftDto extends GovernedDraftDto {
  @ApiProperty({ enum: PLAN }) @IsIn(PLAN) action!: (typeof PLAN)[number];
  @ApiProperty({ format: 'uuid' }) @IsUUID() planKey!: string;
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
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(64) profileId!: string;

  @ApiProperty({ enum: OFFLINE_QUIZ_PROOF_KINDS })
  @IsIn(OFFLINE_QUIZ_PROOF_KINDS)
  proofKind!: string;

  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(128) receiptRef!: string;
}

export class LmsGovernedPublishDto extends LmsSchoolQueryDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(200) intentId!: string;

  @ApiPropertyOptional({ type: String, format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  effectiveUntil?: Date;
}

export class LmsGovernedRecordViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() chainId!: string;
  @ApiProperty() version!: number;
  @ApiProperty() stage!: string;
  @ApiProperty() action!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() evidenceRef!: string;
  @ApiProperty() drafterId!: string;
  @ApiProperty({ type: String, nullable: true }) publisherId!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) effectiveFrom!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effectiveUntil!: Date | null;
  @ApiPropertyOptional() contributionId?: string;
  @ApiPropertyOptional() holdRef?: string;
  @ApiPropertyOptional() planKey?: string;
  @ApiPropertyOptional() policyRef?: string;
  @ApiPropertyOptional({ type: [LmsPlanItemDto] }) items?: LmsPlanItemDto[];
  @ApiPropertyOptional() profileId?: string;
  @ApiPropertyOptional() proofKind?: string;
  @ApiPropertyOptional() receiptRef?: string;
}
export class LmsGovernedHistoryPageDto extends historyPageDto(
  LmsGovernedRecordViewDto,
) {}

export class LmsPendingQueryDto extends LmsSchoolQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number;
}

export class LmsPendingPageDto {
  @ApiProperty({ type: [LmsGovernedRecordViewDto], maxItems: 20 })
  items!: LmsGovernedRecordViewDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextAfter!: string | null;
}
