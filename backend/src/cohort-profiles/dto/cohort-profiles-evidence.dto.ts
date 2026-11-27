import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  CohortProfilesIntentDto,
  SLUG_PATTERN,
} from './cohort-profiles-common.dto';

export const BUDGET_METRICS = [
  'startup',
  'interaction',
  'api',
  'payload',
  'memory',
  'battery',
  'storage',
  'sync',
] as const;
export const BUDGET_UNITS = [
  'milliseconds',
  'bytes',
  'percent',
  'milliamp_hours',
] as const;

/**
 * Methodology fields are optional at the transport layer on purpose: a budget
 * without them is a domain refusal (422 PROFILE.BUDGET.METHODOLOGY_MISSING naming
 * every missing field), not a generic 400 (FR-002).
 */
export class CohortProfilesBudgetDeviceDto {
  @ApiPropertyOptional({ description: 'Exact device model' })
  @IsOptional()
  @IsString()
  @Length(1, 128)
  model?: string;
  @ApiPropertyOptional({ description: 'Exact OS and version' })
  @IsOptional()
  @IsString()
  @Length(1, 64)
  os?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_048_576)
  ram_mb?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65_536)
  storage_gb?: number;
  @ApiPropertyOptional({
    description: 'Browser and version, or the native app build',
  })
  @IsOptional()
  @IsString()
  @Length(1, 128)
  browser?: string;
}

export class CohortProfilesBudgetNetworkDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @Length(1, 64) name?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10_000_000)
  downlink_kbps?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60_000)
  rtt_ms?: number;
}

export class CohortProfilesRecordBudgetDto extends CohortProfilesIntentDto {
  @ApiProperty() @IsString() @Matches(SLUG_PATTERN) profile_key!: string;
  @ApiProperty({ enum: BUDGET_METRICS })
  @IsIn(BUDGET_METRICS)
  metric!: (typeof BUDGET_METRICS)[number];
  @ApiPropertyOptional({ type: CohortProfilesBudgetDeviceDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => CohortProfilesBudgetDeviceDto)
  device?: CohortProfilesBudgetDeviceDto;
  @ApiPropertyOptional({ type: CohortProfilesBudgetNetworkDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => CohortProfilesBudgetNetworkDto)
  network?: CohortProfilesBudgetNetworkDto;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 128)
  power_condition?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 128)
  storage_condition?: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  percentile?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10_000_000)
  sample_size?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601({ strict: true })
  window_start?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsISO8601({ strict: true })
  window_end?: string;
  @ApiProperty({ description: 'Measured value as an exact decimal string' })
  @IsString()
  @Matches(/^\d{1,12}(\.\d{1,4})?$/)
  value!: string;
  @ApiProperty({ enum: BUDGET_UNITS })
  @IsIn(BUDGET_UNITS)
  unit!: (typeof BUDGET_UNITS)[number];
  @ApiProperty() @IsString() @Length(1, 128) owner!: string;
  @ApiProperty() @IsString() @Length(1, 256) evidence_ref!: string;
}

export const LOCALE_CHECK_RESULTS = ['PASS', 'FAIL'] as const;
type CheckResult = (typeof LOCALE_CHECK_RESULTS)[number];

export class CohortProfilesLocaleChecksDto {
  @ApiPropertyOptional({ enum: LOCALE_CHECK_RESULTS })
  @IsOptional()
  @IsIn(LOCALE_CHECK_RESULTS)
  rtl?: CheckResult;
  @ApiPropertyOptional({ enum: LOCALE_CHECK_RESULTS })
  @IsOptional()
  @IsIn(LOCALE_CHECK_RESULTS)
  script_glyph?: CheckResult;
  @ApiPropertyOptional({ enum: LOCALE_CHECK_RESULTS })
  @IsOptional()
  @IsIn(LOCALE_CHECK_RESULTS)
  long_name?: CheckResult;
  @ApiPropertyOptional({ enum: LOCALE_CHECK_RESULTS })
  @IsOptional()
  @IsIn(LOCALE_CHECK_RESULTS)
  text_scale?: CheckResult;
  @ApiPropertyOptional({ enum: LOCALE_CHECK_RESULTS })
  @IsOptional()
  @IsIn(LOCALE_CHECK_RESULTS)
  keyboard?: CheckResult;
  @ApiPropertyOptional({ enum: LOCALE_CHECK_RESULTS })
  @IsOptional()
  @IsIn(LOCALE_CHECK_RESULTS)
  switch_access?: CheckResult;
  @ApiPropertyOptional({ enum: LOCALE_CHECK_RESULTS })
  @IsOptional()
  @IsIn(LOCALE_CHECK_RESULTS)
  screen_reader?: CheckResult;
  @ApiPropertyOptional({
    enum: LOCALE_CHECK_RESULTS,
    description: 'Native only: 48dp targets',
  })
  @IsOptional()
  @IsIn(LOCALE_CHECK_RESULTS)
  target_48dp?: CheckResult;
}

export class CohortProfilesLocaleJourneyDto {
  @ApiProperty({ description: 'Critical journey id, e.g. login, recovery' })
  @IsString()
  @Matches(SLUG_PATTERN)
  journey!: string;
  @ApiProperty({ type: CohortProfilesLocaleChecksDto })
  @ValidateNested()
  @Type(() => CohortProfilesLocaleChecksDto)
  checks!: CohortProfilesLocaleChecksDto;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 256)
  evidence_ref?: string;
}

export const LOCALE_SURFACES = ['web', 'native'] as const;
export const LOCALE_REVIEW_KINDS = [
  'professional',
  'context_competent',
] as const;

export class CohortProfilesLocaleAdmissionDto extends CohortProfilesIntentDto {
  @ApiProperty({ enum: LOCALE_SURFACES })
  @IsIn(LOCALE_SURFACES)
  surface!: (typeof LOCALE_SURFACES)[number];
  @ApiProperty({ description: 'ISO 15924 script code' })
  @Matches(/^[A-Z][a-z]{3}$/)
  script!: string;
  @ApiProperty({ enum: ['ltr', 'rtl'] }) @IsIn(['ltr', 'rtl']) direction!:
    'ltr' | 'rtl';
  @ApiProperty() @IsString() @Length(1, 64) translation_key_version!: string;
  @ApiProperty({
    type: [String],
    description: 'Critical translation keys still untranslated',
  })
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  @Length(1, 256, { each: true })
  untranslated_critical_keys!: string[];
  @ApiProperty({ type: [CohortProfilesLocaleJourneyDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CohortProfilesLocaleJourneyDto)
  journeys!: CohortProfilesLocaleJourneyDto[];
  @ApiPropertyOptional({ enum: LOCALE_REVIEW_KINDS })
  @IsOptional()
  @IsIn(LOCALE_REVIEW_KINDS)
  review_kind?: (typeof LOCALE_REVIEW_KINDS)[number];
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 256)
  review_ref?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 256)
  a11y_ref?: string;
  @ApiPropertyOptional({
    enum: ['WCAG_2_2_AA'],
    description: 'Web conformance level evidenced',
  })
  @IsOptional()
  @IsIn(['WCAG_2_2_AA'])
  wcag_level?: 'WCAG_2_2_AA';
}

export class CohortProfilesLocaleParamDto {
  @ApiProperty({ description: 'BCP 47 language tag, e.g. en, en-GB, am-Ethi' })
  @Matches(/^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|\d{3}))?$/)
  locale!: string;
}
