import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * BPA-ACADEMIC-STRUCTURE request and response contracts (feature 02).
 * Every number that carries meaning (maximum, score, weight, required total) is a
 * decimal STRING: a JSON number is rejected by the @Matches/@IsString validators, so a
 * binary float never reaches the arithmetic (FR-006). Client totals, letters and
 * contributions are not request properties at all (SC-004; forbidNonWhitelisted).
 * Route paths are relative to /api/v1. Spec: features/feature-02-academic-structure.md.
 */

/** Exact decimal string, up to four fraction digits (numeric(12,4) / numeric(7,4)). */
export const EXACT_DECIMAL_PATTERN = /^-?(0|[1-9]\d*)(\.\d{1,4})?$/;
const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
/** FR-002: upper bound on responsible actors of one definition version (bounded write fan-out). */
export const RESPONSIBLE_ACTOR_LIMIT = 20;
/** Closed catalogue of named rounding policies (O-02-1); keep in step with the migration CHECK. */
export const ROUNDING_POLICY_NAMES = ['HALF_UP_2DP'] as const;

export class AssessmentWeightDto {
  @ApiProperty({ maxLength: 100, example: 'test' })
  @IsString()
  @MaxLength(100)
  component_key!: string;

  @ApiProperty({
    type: String,
    description: 'Exact percentage points, decimal string (never a number)',
    example: '30',
  })
  @IsString()
  @Matches(/^(0|[1-9]\d*)(\.\d{1,4})?$/, {
    message: 'weight must be an exact decimal string',
  })
  weight!: string;
}

/** Shared body for publishing a policy and for superseding one (full new content). */
export class AssessmentPolicyContentDto {
  @ApiProperty({ format: 'uuid', description: 'School leaf (ADR-006)' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'date', example: '2026-01-01' })
  @IsString()
  @Matches(CALENDAR_DATE_PATTERN, {
    message: 'effective_from must be YYYY-MM-DD',
  })
  effective_from!: string;

  @ApiProperty({ enum: ROUNDING_POLICY_NAMES })
  @IsIn([...ROUNDING_POLICY_NAMES])
  rounding_policy!: string;

  @ApiProperty({
    type: String,
    example: '100',
    description: 'Required weight total, decimal string',
  })
  @IsString()
  @Matches(/^(0|[1-9]\d*)(\.\d{1,4})?$/, {
    message: 'required_total must be an exact decimal string',
  })
  required_total!: string;

  @ApiProperty({ type: [AssessmentWeightDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AssessmentWeightDto)
  weights!: AssessmentWeightDto[];

  @ApiPropertyOptional({
    description:
      'Explicit treatment per status (absent, exempt, accommodated, not_assessed): "EXCLUDED" or omitted (refused)',
    type: Object,
  })
  @IsOptional()
  @IsObject()
  status_semantics?: Record<string, string>;

  @ApiPropertyOptional({
    maxLength: 100,
    description: 'Profile key of the school letter/descriptor mapping (O-02-2)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  descriptor_profile_key?: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Stable intent id; binds the effect (INV-CONC-006)',
  })
  @IsUUID()
  intent_id!: string;
}

export class PublishAssessmentPolicyDto extends AssessmentPolicyContentDto {}

export class SupersedeAssessmentPolicyDto extends AssessmentPolicyContentDto {
  @ApiProperty({
    type: Number,
    description:
      'Version the author saw; compare-and-set (409 STALE_BASE_VERSION)',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;
}

export class AssessmentPolicyListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque keyset cursor (version number of the last row)',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[1-9]\d{0,8}$/, { message: 'cursor is invalid' })
  cursor?: string;
}

export class DefineAssessmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Academic period (terms.id)' })
  @IsUUID()
  period_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Subject (subjects.id)' })
  @IsUUID()
  subject_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Cohort (classes.id)' })
  @IsUUID()
  cohort_id!: string;

  @ApiProperty({ maxLength: 100, example: 'test' })
  @IsString()
  @MaxLength(100)
  component_key!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Bound, current grading policy version',
  })
  @IsUUID()
  policy_version_id!: string;

  @ApiProperty({
    type: String,
    example: '20',
    description: 'Maximum score, decimal string',
  })
  @IsString()
  @Matches(EXACT_DECIMAL_PATTERN, {
    message: 'max_score must be an exact decimal string',
  })
  max_score!: string;

  @ApiProperty({ maxLength: 50, example: 'marks' })
  @IsString()
  @MaxLength(50)
  unit!: string;

  @ApiProperty({
    type: String,
    example: '30',
    description: 'Weight in percentage points, decimal string',
  })
  @IsString()
  @Matches(EXACT_DECIMAL_PATTERN, {
    message: 'weight must be an exact decimal string',
  })
  weight!: string;

  @ApiProperty({ format: 'date', example: '2026-03-01' })
  @IsString()
  @Matches(CALENDAR_DATE_PATTERN, {
    message: 'assessment_date must be YYYY-MM-DD',
  })
  assessment_date!: string;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    minItems: 1,
    maxItems: RESPONSIBLE_ACTOR_LIMIT,
    description:
      'Responsible actors (FR-002). Each must hold a live assignment for this subject, cohort and period in this school (422 RESPONSIBLE_ACTOR_INVALID).',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(RESPONSIBLE_ACTOR_LIMIT)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  responsible_actor_ids!: string[];

  @ApiProperty({
    format: 'uuid',
    description:
      'Stable intent id; part of the effect digest bound to the Idempotency-Key (FR-005)',
  })
  @IsUUID()
  intent_id!: string;
}

export class ChangeAssessmentDto extends DefineAssessmentDto {
  @ApiProperty({
    type: Number,
    description: 'Current version the author based the change on',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;
}

export class PreviewAssessmentDto {
  @ApiProperty({
    enum: [
      'ENTERED',
      'BLANK',
      'ABSENT',
      'EXEMPT',
      'ACCOMMODATED',
      'NOT_ASSESSED',
    ],
  })
  @IsIn([
    'ENTERED',
    'BLANK',
    'ABSENT',
    'EXEMPT',
    'ACCOMMODATED',
    'NOT_ASSESSED',
  ])
  status!: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Source score, decimal string (required for ENTERED)',
  })
  @IsOptional()
  @IsString()
  @Matches(EXACT_DECIMAL_PATTERN, {
    message: 'score must be an exact decimal string',
  })
  score?: string;
}

export class AssessmentPolicyVersionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ format: 'date' }) effective_from!: string;
  @ApiProperty({ format: 'date', nullable: true, type: String }) effective_to!:
    string | null;
  @ApiProperty({ enum: ROUNDING_POLICY_NAMES }) rounding_policy!: string;
  @ApiProperty({ type: String }) required_total!: string;
  @ApiProperty({ type: [AssessmentWeightDto] }) weights!: AssessmentWeightDto[];
  @ApiProperty({ type: Object }) status_semantics!: Record<string, string>;
  @ApiProperty({ nullable: true, type: String }) descriptor_profile_key!:
    string | null;
}

export class AssessmentDefinitionVersionDto {
  @ApiProperty({ format: 'uuid' }) definition_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) period_id!: string;
  @ApiProperty({ format: 'uuid' }) subject_id!: string;
  @ApiProperty({ format: 'uuid' }) cohort_id!: string;
  @ApiProperty() component_key!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ nullable: true, type: Number }) supersedes_version!:
    number | null;
  @ApiProperty({ format: 'uuid' }) policy_version_id!: string;
  @ApiProperty({ type: String }) max_score!: string;
  @ApiProperty() unit!: string;
  @ApiProperty({ type: String }) weight!: string;
  @ApiProperty({ format: 'date' }) assessment_date!: string;
  @ApiProperty({
    type: [String],
    format: 'uuid',
    description:
      'Responsible actors of this version (FR-002); empty only for a version written before actors were recorded',
  })
  responsible_actor_ids!: string[];
}

export class ChangeAssessmentResponseDto extends AssessmentDefinitionVersionDto {
  @ApiPropertyOptional({
    description: 'True when grades already reference the prior version',
  })
  in_use?: boolean;

  @ApiPropertyOptional({ description: 'Always true: version N stays readable' })
  prior_version_retained?: boolean;
}

export class AssessmentPreviewDto {
  @ApiProperty({ example: true }) preview!: true;
  @ApiProperty({ enum: ['ENTERED', 'NOT_ENTERED', 'NOT_COUNTED'] })
  outcome!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    example: '25.5',
    description: 'Exact contribution before rounding; null unless ENTERED',
  })
  contribution!: string | null;
  @ApiProperty({ type: String, nullable: true, example: '25.50' })
  rounded_contribution!: string | null;
  @ApiProperty({ enum: ROUNDING_POLICY_NAMES }) rounding_policy!: string;
}

export class AssessmentVersionListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque keyset cursor (version number of the last row)',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[1-9]\d{0,8}$/, { message: 'cursor is invalid' })
  cursor?: string;
}

export class AssessmentListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  period_id!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque keyset cursor (definition id of the last row)',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}
