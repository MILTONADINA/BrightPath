import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export const REVIEW_REASONS = [
  'age_dispute',
  'custody_dispute',
  'account_restriction',
  'withdrawal',
] as const;

export const REVIEW_ACTIONS = [
  'hold',
  'propose_end',
  'withdraw',
  'reject',
  'confirm_end',
  'lift',
  'release_pickup',
] as const;
const PARTY_TYPES = ['guardian', 'principal'] as const;

export class ReviewQueryDto {
  @ApiPropertyOptional({ enum: ['cases', 'links'] })
  @IsOptional()
  @IsIn(['cases', 'links'])
  view?: 'cases' | 'links';
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  after?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;
  @ApiPropertyOptional({ maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class GuardianAccessPausedQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() after?: string;
  @ApiPropertyOptional({ maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

const needsReason = (body: GuardianReviewDto) =>
  body.action === 'hold' || body.action === 'propose_end';
const newCase = (body: GuardianReviewDto) => !body.case_id;

export class GuardianCompanionDto {
  @ApiProperty() @IsUUID() case_id!: string;
  @ApiProperty()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;
}

export class GuardianReviewDto {
  @ApiProperty({ enum: REVIEW_ACTIONS })
  @IsIn(REVIEW_ACTIONS)
  action!: (typeof REVIEW_ACTIONS)[number];
  @ApiProperty() @IsUUID() intent_id!: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() case_id?: string;
  @ApiPropertyOptional()
  @ValidateIf((b: GuardianReviewDto) => !newCase(b))
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version?: number;
  @ApiPropertyOptional()
  @ValidateIf(newCase)
  @IsUUID()
  learner_id?: string;
  @ApiPropertyOptional({ enum: PARTY_TYPES })
  @ValidateIf(newCase)
  @IsIn(PARTY_TYPES)
  party_type?: (typeof PARTY_TYPES)[number];
  @ApiPropertyOptional() @ValidateIf(newCase) @IsUUID() party_id?: string;
  @ApiPropertyOptional({ enum: REVIEW_REASONS })
  @ValidateIf(
    (b: GuardianReviewDto) => needsReason(b) || b.reason !== undefined,
  )
  @IsIn(REVIEW_REASONS)
  reason?: (typeof REVIEW_REASONS)[number];
  @ApiPropertyOptional()
  @ValidateIf(needsReason)
  @IsString()
  @Matches(/\S/)
  @MaxLength(240)
  evidence?: string;
  /** Same-contact records the reviewer unticked; every other one is held. */
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID(undefined, { each: true })
  leave_ids?: string[];
  /** On a lift: every record held in the same act, at the version on screen. */
  @ApiPropertyOptional({ type: [GuardianCompanionDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => GuardianCompanionDto)
  companions?: GuardianCompanionDto[];
  @ApiPropertyOptional()
  @ValidateIf((b: GuardianReviewDto) => b.action === 'release_pickup')
  @IsUUID()
  pickup_id?: string;
}

export class SameContactDto {
  @ApiProperty() @IsUUID() party_id!: string;
  @ApiProperty() @IsString() guardian!: string;
}

export class GuardianSuspendedPickupDto {
  @ApiProperty() @IsUUID() pickup_id!: string;
  @ApiProperty() @IsString() name!: string;
}

export class GuardianCompanionViewDto {
  @ApiProperty() @IsUUID() case_id!: string;
  @ApiProperty() @IsInt() version!: number;
  @ApiProperty() @IsString() guardian!: string;
}

export class GuardianReviewItemDto {
  @ApiProperty() @IsString() learner!: string;
  @ApiProperty() @IsString() guardian!: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() case_id?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() version?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() state?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() learner_id?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() party_type?: string;
  @ApiPropertyOptional() @IsOptional() @IsUUID() party_id?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() overdue?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() waiting?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() new_person_added?: boolean;
  @ApiPropertyOptional({ type: [SameContactDto] })
  @IsOptional()
  @IsArray()
  same_contact?: SameContactDto[];
  @ApiPropertyOptional({ type: [GuardianSuspendedPickupDto] })
  @IsOptional()
  @IsArray()
  suspended_pickups?: GuardianSuspendedPickupDto[];
  @ApiPropertyOptional({ type: [GuardianCompanionViewDto] })
  @IsOptional()
  @IsArray()
  companions?: GuardianCompanionViewDto[];
  @ApiPropertyOptional() @IsOptional() @IsString() reason?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() evidence?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() can_hold?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() can_propose?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() can_withdraw?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() can_reject?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() can_confirm?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() can_lift?: boolean;
}

export class GuardianReviewPageDto {
  @ApiProperty({ type: [GuardianReviewItemDto] })
  @Type(() => GuardianReviewItemDto)
  @ValidateNested({ each: true })
  items!: GuardianReviewItemDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  @IsIn(['LIVE_KEYSET'])
  pagination!: 'LIVE_KEYSET';
  @ApiPropertyOptional({ type: String, nullable: true })
  next_cursor!: string | null;
  @ApiProperty() complete!: boolean;
}

export class GuardianReviewResultDto {
  @ApiProperty() @IsString() outcome!: string;
}

export class GuardianAccessPausedItemDto {
  @ApiProperty() @IsString() learner!: string;
}

export class GuardianAccessPausedDto {
  @ApiProperty({ type: [GuardianAccessPausedItemDto] })
  @Type(() => GuardianAccessPausedItemDto)
  @ValidateNested({ each: true })
  items!: GuardianAccessPausedItemDto[];
  @ApiPropertyOptional({ type: String, nullable: true })
  next_cursor!: string | null;
  @ApiProperty() complete!: boolean;
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  @IsIn(['LIVE_KEYSET'])
  pagination!: 'LIVE_KEYSET';
}
