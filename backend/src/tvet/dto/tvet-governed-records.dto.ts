import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

class TvetGovernedDecisionDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(2000) reason!: string;
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  evidence_ref!: string;
}

class TvetGovernedRequestDto extends TvetGovernedDecisionDto {
  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  effective_from!: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_until?: string;
}

const isGrant = (dto: { action?: string }) => dto.action === 'grant';

export class TvetAssessorQualificationRequestDto extends TvetGovernedRequestDto {
  @ApiProperty({ enum: ['grant', 'withdraw'] })
  @IsIn(['grant', 'withdraw'])
  action!: 'grant' | 'withdraw';

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf(isGrant)
  @IsUUID()
  staff_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  rule_version_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  unit_key?: string;

  @ApiPropertyOptional()
  @ValidateIf(isGrant)
  @IsBoolean()
  external?: boolean;

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((dto: { action?: string }) => dto.action === 'withdraw')
  @IsUUID()
  qualification_id?: string;
}

export class TvetPlacementRecordRequestDto extends TvetGovernedRequestDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() attachment_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() partner_id!: string;
  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;
  @ApiProperty() @IsBoolean() withdrawn!: boolean;
}

export class TvetGovernedReviewDto extends TvetGovernedDecisionDto {
  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsIn(['approve', 'reject'])
  decision!: 'approve' | 'reject';
}

export class TvetGovernedQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after_id?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ enum: ['true', 'false'] })
  @IsOptional()
  @IsIn(['true', 'false'])
  own?: 'true' | 'false';
}

export class TvetGovernedRequestView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() family!: string;
  @ApiProperty({ format: 'uuid' }) author_id!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  payload!: Record<string, unknown>;
  @ApiProperty({ type: String, nullable: true }) decision!: string | null;
  @ApiProperty({ type: String, nullable: true }) review_id!: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  reviewer_id?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  review_reason?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  review_evidence_ref?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true, format: 'date-time' })
  reviewed_at?: Date | null;
}

export class TvetGovernedRequestPageView {
  @ApiProperty({ type: [TvetGovernedRequestView] })
  data!: TvetGovernedRequestView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class TvetGovernedReviewView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) submission_id!: string;
  @ApiProperty({ enum: ['approve', 'reject'] }) decision!: string;
}

export class TvetPlacementRecordReviewDto extends TvetGovernedReviewDto {
  @ApiProperty({ minimum: 1, description: 'The draft version reviewed' })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  reviewed_version!: number;
}

export class TvetPlacementRecordRequestView extends TvetGovernedRequestView {
  @ApiProperty({ format: 'date-time' }) drafted_at!: Date;
  @ApiProperty({ description: 'Draft number of this attachment' })
  version!: number;
  @ApiProperty({ description: 'No later draft of this attachment exists' })
  newest!: boolean;
}

export class TvetPlacementRecordPageView {
  @ApiProperty({ type: [TvetPlacementRecordRequestView] })
  data!: TvetPlacementRecordRequestView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ description: 'The caller is the named approver' })
  may_review!: boolean;
}

export const PLACEMENT_CHOICE_KINDS = [
  'attachment',
  'partner',
  'evidence',
] as const;

export class TvetPlacementChoiceQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;

  @ApiProperty({ enum: PLACEMENT_CHOICE_KINDS })
  @IsIn(PLACEMENT_CHOICE_KINDS)
  kind!: (typeof PLACEMENT_CHOICE_KINDS)[number];

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((dto: { kind?: string }) => dto.kind === 'evidence')
  @IsUUID()
  attachment_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after_id?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class TvetPlacementChoiceView {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiPropertyOptional({ description: 'Published version of an attachment' })
  record_version?: number;
}

export class TvetPlacementChoicePageView {
  @ApiProperty({ type: [TvetPlacementChoiceView] })
  data!: TvetPlacementChoiceView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
