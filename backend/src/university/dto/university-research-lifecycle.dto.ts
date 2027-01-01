import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDate,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { POLICY_FAMILIES } from '../examination-policies/policy-values.helper';

export class LifecycleSchoolQueryDto {
  @ApiProperty() @IsUUID() organization_id!: string;
}
export class ResearchPolicyParamsDto {
  @ApiProperty({ enum: POLICY_FAMILIES })
  @IsIn(POLICY_FAMILIES)
  family!: (typeof POLICY_FAMILIES)[number];
}
export class ResearchPolicyVersionParamsDto extends ResearchPolicyParamsDto {
  @ApiProperty() @IsUUID() id!: string;
}
export class ResearchPolicyQueryDto extends LifecycleSchoolQueryDto {
  @ApiProperty() @IsUUID() programme_id!: string;
}
export class ResearchProgrammeListQueryDto extends LifecycleSchoolQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() cursor?: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
export class ResearchPolicyDraftListQueryDto extends ResearchPolicyQueryDto {
  @ApiPropertyOptional({
    description: 'Answer drafts older than this revision.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  before_revision?: number;
  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
export class LifecycleEvidenceDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) reference!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) provenance!: string;
}
/** The research policy values a caller may send; each family reads its own. */
export class ResearchPolicyValuesDto {
  @ApiPropertyOptional({ type: [String], maxItems: 100 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(4000, { each: true })
  labels?: string[];
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  external_examiner_required?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() viva_required?: boolean;
  @ApiPropertyOptional({ type: [String], maxItems: 100 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(4000, { each: true })
  qualifications?: string[];
  @ApiPropertyOptional({ minimum: 0, maximum: 2147483647 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  capacity?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  co_supervisor_allowed?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requires_proposal_review?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  composition?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  conflict?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  continuity?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  appeal?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  classification?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  rationale?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  examiner_requirement?: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 2147483647 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  duration_days?: number;
  @ApiPropertyOptional({ type: [String], maxItems: 100 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(4000, { each: true })
  required_authorities?: string[];
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  award_includes_assessment?: boolean;
}
export class ResearchPolicyWriteDto extends ResearchPolicyQueryDto {
  @ApiProperty() @IsUUID() intent_id!: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsUUID()
  expected_head_id?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsUUID()
  draft_id?: string | null;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(500) reason!: string;
  @ApiProperty({ type: [LifecycleEvidenceDto], maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => LifecycleEvidenceDto)
  evidence!: LifecycleEvidenceDto[];
  @ApiProperty({ type: String, format: 'date-time' })
  @Type(() => Date)
  @IsDate()
  valid_from!: Date;
  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  valid_to?: Date | null;
  @ApiPropertyOptional({ type: ResearchPolicyValuesDto })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => ResearchPolicyValuesDto)
  values?: ResearchPolicyValuesDto;
}
export class UniversityLifecycleView {
  @ApiProperty() @IsUUID() id!: string;
  @ApiProperty() @IsString() @MaxLength(64) family!: string;
  @ApiProperty() @IsInt() @Min(1) @Max(2147483647) version!: number;
  @ApiProperty() @IsString() @MaxLength(32) state!: string;
  @ApiProperty({ type: 'object', additionalProperties: true }) values!: object;
}
export class ResearchProgrammeChoiceView {
  @ApiProperty() @IsUUID() id!: string;
  @ApiProperty() @IsString() @MaxLength(500) name!: string;
  @ApiProperty() @IsString() @MaxLength(128) code!: string;
}
export class ResearchProgrammeListView {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  @IsIn(['LIVE_KEYSET'])
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ResearchProgrammeChoiceView], maxItems: 100 })
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ResearchProgrammeChoiceView)
  items!: ResearchProgrammeChoiceView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
}
export class ResearchPolicyDraftView extends UniversityLifecycleView {
  @ApiProperty({ type: String, nullable: true })
  expected_head_id!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) valid_from!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  valid_to!: Date | null;
  @ApiProperty() @IsString() @MaxLength(4000) reason!: string;
  @ApiProperty() @IsBoolean() drafted_by_me!: boolean;
  @ApiProperty({
    description:
      'Based on the current head, not retroactive, and drafted by another person.',
  })
  @IsBoolean()
  publishable!: boolean;
}
export class ScheduledResearchPublication {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, format: 'date-time' }) valid_from!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  valid_to!: Date | null;
}
export class ResearchPolicyHistoryView {
  @ApiProperty({ type: String, format: 'uuid' }) @IsUUID() id!: string;
  @ApiProperty({ type: Number }) @IsInt() version!: number;
  @ApiProperty({ enum: ['publish', 'withdraw'] })
  @IsIn(['publish', 'withdraw'])
  action!: string;
  @ApiProperty({ type: String, format: 'date-time' }) valid_from!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  valid_to!: Date | null;
  @ApiProperty({ type: String }) @IsString() reason!: string;
}
export class ResearchPolicyDraftListView {
  @ApiProperty({ type: [ResearchPolicyHistoryView], maxItems: 100 })
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ResearchPolicyHistoryView)
  history!: ResearchPolicyHistoryView[];
  @ApiProperty({ type: ScheduledResearchPublication, nullable: true })
  @ValidateNested()
  @Type(() => ScheduledResearchPublication)
  scheduled!: ScheduledResearchPublication | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  @IsIn(['LIVE_KEYSET'])
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ResearchPolicyDraftView], maxItems: 100 })
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ResearchPolicyDraftView)
  items!: ResearchPolicyDraftView[];
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Latest publication or withdrawal, in force or not yet.',
  })
  head_id!: string | null;
  @ApiProperty({ type: Number, nullable: true })
  next_before_revision!: number | null;
}
