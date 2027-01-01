import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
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
  ValidateNested,
} from 'class-validator';
import { LmsSchoolQueryDto } from '../../lms-lifecycle.dto';

/** One destination (external resources) or one ceiling (transfer limits). */
export class LmsGovernanceDraftEntryDto {
  @ApiPropertyOptional({ maxLength: 253 })
  @IsOptional()
  @IsString()
  @MaxLength(253)
  host?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  path_prefix?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allow_subdomains?: boolean;

  @ApiPropertyOptional({ enum: ['none', 'approved_only'] })
  @IsOptional()
  @IsIn(['none', 'approved_only'])
  redirect_policy?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  tracking_params_allowed?: boolean;

  @ApiPropertyOptional({ enum: ['approved', 'unreviewed', 'refused'] })
  @IsOptional()
  @IsIn(['approved', 'unreviewed', 'refused'])
  age_safety_status?: string;

  @ApiPropertyOptional({ enum: ['approved', 'unreviewed', 'refused'] })
  @IsOptional()
  @IsIn(['approved', 'unreviewed', 'refused'])
  accessibility_status?: string;

  @ApiPropertyOptional({ enum: ['available', 'unavailable'] })
  @IsOptional()
  @IsIn(['available', 'unavailable'])
  link_status?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601()
  @MaxLength(40)
  link_checked_at?: string;

  @ApiPropertyOptional({ maxLength: 1000, nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  alternative_url?: string | null;

  @ApiPropertyOptional({ maxLength: 64 })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  category?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 9007199254740991 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  limit_bytes?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  resumable_approved?: boolean;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  evidence_ref?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  resumable_evidence_ref?: string;
}

export class LmsGovernanceDraftDto extends LmsSchoolQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intentId!: string;

  @ApiProperty({ minimum: 0, maximum: 2147483647 })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  baseVersion!: number;

  @ApiProperty({ enum: ['published', 'withdrawn'] })
  @IsIn(['published', 'withdrawn'])
  state!: 'published' | 'withdrawn';

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601()
  @MaxLength(40)
  effectiveTo!: string;

  @ApiProperty({ type: [LmsGovernanceDraftEntryDto], maxItems: 50 })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => LmsGovernanceDraftEntryDto)
  entries!: LmsGovernanceDraftEntryDto[];
}

export class LmsGovernanceReturnDto extends LmsSchoolQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intentId!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class LmsGovernanceDraftListQueryDto extends LmsSchoolQueryDto {
  @ApiProperty({ enum: ['mine', 'waiting'] })
  @IsIn(['mine', 'waiting'])
  view!: 'mine' | 'waiting';

  @ApiPropertyOptional({ minimum: 1, maximum: 2147483647 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  before?: number;
}

export class LmsGovernanceDraftViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() draftNo!: number;
  @ApiProperty() baseVersion!: number;
  @ApiProperty({ enum: ['published', 'withdrawn'] }) state!: string;
  @ApiProperty({ enum: ['waiting', 'returned', 'approved', 'superseded'] })
  status!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ type: String, nullable: true }) returnReason!: string | null;
  @ApiProperty() effectiveTo!: Date;
  @ApiProperty({ type: Object, isArray: true }) entries!: object[];
  @ApiProperty({ type: Object, isArray: true }) currentEntries!: object[];
}

export class LmsGovernanceDraftPageDto {
  @ApiProperty({ type: [LmsGovernanceDraftViewDto], maxItems: 20 })
  items!: LmsGovernanceDraftViewDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: Number, nullable: true }) nextBefore!: number | null;
  /** The version a new draft is written against. */
  @ApiProperty() publishedVersion!: number;
}
