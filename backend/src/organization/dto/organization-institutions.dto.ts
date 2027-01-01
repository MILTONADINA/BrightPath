import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  DEFAULT_PAGE,
  INSTITUTION_TYPES,
  MAX_PAGE,
} from '../organization-institutions-taxonomy.constants';
import {
  INSTITUTION_LEVELS,
  type InstitutionLevel,
} from '../../common/institution-levels';

/**
 * Feature 62 setup DTOs. The global ValidationPipe runs with whitelist and
 * forbidNonWhitelisted, so tenant_id, recipient lists, provider credentials and
 * any other unknown property are rejected with 400. Tenant and actor come from
 * the verified session only.
 */

/** FR-004 create: one school leaf + one schools profile + taxonomy v1. */
export class InstitutionModelCreateInstitutionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency).',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minLength: 1, maxLength: 255 })
  @IsString()
  @Length(1, 255)
  name!: string;

  @ApiProperty({
    enum: INSTITUTION_TYPES,
    description:
      'Classification only. Choosing a type does not turn on features.',
  })
  @IsIn(INSTITUTION_TYPES)
  institution_type!: (typeof INSTITUTION_TYPES)[number];

  @ApiPropertyOptional({
    enum: INSTITUTION_LEVELS,
    description:
      'Institution level written to the leaf school profile (schools.level). Omitted leaves it unset, which keeps level-gated school-model operations closed.',
  })
  @IsOptional()
  @IsIn(INSTITUTION_LEVELS)
  institution_level?: InstitutionLevel;

  @ApiPropertyOptional({ type: String, maxLength: 120, nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  local_label?: string | null;

  @ApiPropertyOptional({
    description:
      'Leaf type. Only "school" is accepted (ADR-006); any other value answers 422 LEAF_TYPE_INVALID.',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @Length(1, 50)
  organization_type?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Same-tenant group root the leaf sits under.',
  })
  @IsOptional()
  @IsUUID()
  parent_organization_id?: string | null;
}

/** FR-003 taxonomy append: classification data only; enables nothing. */
export class InstitutionModelAppendTaxonomyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    description: 'Version this change was based on (optimistic).',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version_no!: number;

  @ApiProperty({ enum: INSTITUTION_TYPES })
  @IsIn(INSTITUTION_TYPES)
  institution_type!: (typeof INSTITUTION_TYPES)[number];

  @ApiPropertyOptional({ type: String, maxLength: 120, nullable: true })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  local_label?: string | null;
}

export class InstitutionModelKeysetQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: MAX_PAGE, default: DEFAULT_PAGE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    maximum: 2147483647,
    description: 'Return versions below this version_no.',
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  before_version_no?: number;
}

// ------------------------------------------------------------- FR-005 policy

export class InstitutionModelAgePolicyDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: 40,
    description: 'No default: the institution supplies it.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(40)
  age_of_majority_years?: number;
}

export class InstitutionModelGuardianPolicyDto {
  @ApiPropertyOptional({
    description:
      'Whether a minor subject needs an active guardian relationship.',
  })
  @IsOptional()
  @IsBoolean()
  minor_requires_guardian?: boolean;

  @ApiPropertyOptional({
    enum: ['explicit_grant_only', 'none'],
    description:
      'Guardian access to an adult subject: only with that adult’s explicit grant, or never.',
  })
  @IsOptional()
  @IsIn(['explicit_grant_only', 'none'])
  adult_guardian_access?: 'explicit_grant_only' | 'none';
}

export class InstitutionModelCalendarPolicyDto {
  @ApiPropertyOptional({
    maxLength: 120,
    description: 'Reference to the institution calendar definition.',
  })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  calendar_ref?: string;

  @ApiPropertyOptional({
    maxLength: 64,
    description: 'IANA time zone, e.g. Africa/Lagos.',
  })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  timezone?: string;
}

export class InstitutionModelGradingPolicyDto {
  @ApiPropertyOptional({
    maxLength: 120,
    description: 'Reference to the selected grading scheme version.',
  })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  grading_scheme_ref?: string;
}

export class InstitutionModelAttendancePolicyDto {
  @ApiPropertyOptional({ enum: ['daily', 'per_session'] })
  @IsOptional()
  @IsIn(['daily', 'per_session'])
  attendance_mode?: 'daily' | 'per_session';

  @ApiPropertyOptional({
    description: 'Notify the guardian of a minor subject’s absence.',
  })
  @IsOptional()
  @IsBoolean()
  notify_guardian_of_minor_absence?: boolean;
}

/**
 * Elements are optional at the transport layer on purpose: an incomplete
 * policy is a domain refusal (422 POLICY_INCOMPLETE naming the missing
 * element), not a generic 400.
 */
export class InstitutionModelPublishPolicyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    nullable: true,
    type: Number,
    description: 'Current version_no, or null for the first version.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version_no!: number | null;

  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  effective_from!: string;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  @IsOptional()
  @IsDateString()
  effective_to?: string | null;

  @ApiPropertyOptional({ type: InstitutionModelAgePolicyDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => InstitutionModelAgePolicyDto)
  age?: InstitutionModelAgePolicyDto;

  @ApiPropertyOptional({ type: InstitutionModelGuardianPolicyDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => InstitutionModelGuardianPolicyDto)
  guardian?: InstitutionModelGuardianPolicyDto;

  @ApiPropertyOptional({ type: InstitutionModelCalendarPolicyDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => InstitutionModelCalendarPolicyDto)
  calendar?: InstitutionModelCalendarPolicyDto;

  @ApiPropertyOptional({ type: InstitutionModelGradingPolicyDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => InstitutionModelGradingPolicyDto)
  grading?: InstitutionModelGradingPolicyDto;

  @ApiPropertyOptional({ type: InstitutionModelAttendancePolicyDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => InstitutionModelAttendancePolicyDto)
  attendance?: InstitutionModelAttendancePolicyDto;
}

// ------------------------------------------------------------ responses

export class InstitutionModelTaxonomyVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ enum: INSTITUTION_TYPES }) institution_type!: string;
  @ApiProperty({ nullable: true, type: String }) local_label!: string | null;
  @ApiProperty({ format: 'date-time', type: String }) created_at!: Date;
}

export class InstitutionModelInstitutionResponseDto {
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ enum: ['school'] }) organization_type!: string;
  @ApiProperty({ format: 'uuid' }) school_id!: string;
  @ApiProperty({ type: InstitutionModelTaxonomyVersionResponseDto })
  taxonomy!: InstitutionModelTaxonomyVersionResponseDto;
  @ApiProperty({
    type: [String],
    description: 'Always empty: a classification enables nothing.',
  })
  enabled_operations!: string[];
}

export class InstitutionModelTaxonomyPageDto {
  @ApiProperty({ type: [InstitutionModelTaxonomyVersionResponseDto] })
  items!: InstitutionModelTaxonomyVersionResponseDto[];
  @ApiProperty({ nullable: true, type: Number }) next_before_version_no!:
    number | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class InstitutionModelPolicyVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ format: 'date-time', type: String }) effective_from!: Date;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  effective_to!: Date | null;
  @ApiProperty({ type: Object }) age_policy!: Record<string, unknown>;
  @ApiProperty({ type: Object }) guardian_policy!: Record<string, unknown>;
  @ApiProperty({ type: Object }) calendar_policy!: Record<string, unknown>;
  @ApiProperty({ type: Object }) grading_policy!: Record<string, unknown>;
  @ApiProperty({ type: Object }) attendance_policy!: Record<string, unknown>;
  @ApiProperty({ format: 'date-time', type: String }) created_at!: Date;
}

export class InstitutionModelPolicyPageDto {
  @ApiProperty({ type: [InstitutionModelPolicyVersionResponseDto] })
  items!: InstitutionModelPolicyVersionResponseDto[];
  @ApiProperty({ nullable: true, type: Number }) next_before_version_no!:
    number | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class InstitutionModelOperationAccessResponseDto {
  @ApiProperty() operation!: string;
  @ApiProperty() allowed!: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    enum: [
      'row_not_activatable',
      'operation_not_admitted',
      'dependency_not_admitted',
    ],
  })
  refusal!: string | null;
  @ApiProperty({
    type: Object,
    isArray: true,
    description: 'Applicability blockers (cell, reason).',
  })
  blockers!: Array<{ cell: string; reason: string }>;
}
