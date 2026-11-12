import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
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

/** Separate inventories that can never borrow each other's approval (FR-004). */
export const SIGNAL_INVENTORY_TYPES = [
  'OPERATIONS',
  'ANALYTICS',
  'CRASH',
  'REPLAY',
] as const;
export const SIGNAL_UNITS = [
  'count',
  'milliseconds',
  'seconds',
  'bytes',
  'ratio',
] as const;
/** Field transforms: no free-text transform exists, so raw text can never survive. */
export const SIGNAL_FIELD_TRANSFORMS = [
  'OPAQUE_ID',
  'CATEGORY',
  'NUMBER',
  'BOOLEAN',
] as const;

export class CohortProfilesSignalFieldDto {
  @ApiProperty() @IsString() @Matches(SLUG_PATTERN) name!: string;
  @ApiProperty({ enum: SIGNAL_FIELD_TRANSFORMS })
  @IsIn(SIGNAL_FIELD_TRANSFORMS)
  transform!: (typeof SIGNAL_FIELD_TRANSFORMS)[number];
  @ApiPropertyOptional({
    type: [String],
    description: 'Closed value set (required for CATEGORY)',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @Matches(SLUG_PATTERN, { each: true })
  allowed_values?: string[];
}

export class CohortProfilesSignalLabelDto {
  @ApiProperty() @IsString() @Matches(SLUG_PATTERN) name!: string;
  @ApiProperty({
    type: [String],
    description: 'Closed label values (bounded cardinality)',
  })
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @Matches(SLUG_PATTERN, { each: true })
  allowed_values!: string[];
}

export class CohortProfilesApproveSignalInventoryDto extends CohortProfilesIntentDto {
  @ApiProperty({ enum: SIGNAL_INVENTORY_TYPES })
  @IsIn(SIGNAL_INVENTORY_TYPES)
  inventory_type!: (typeof SIGNAL_INVENTORY_TYPES)[number];
  @ApiProperty() @IsString() @Matches(SLUG_PATTERN) journey!: string;
  @ApiProperty() @IsString() @Matches(SLUG_PATTERN) signal_name!: string;
  @ApiProperty({ enum: SIGNAL_UNITS })
  @IsIn(SIGNAL_UNITS)
  unit!: (typeof SIGNAL_UNITS)[number];
  @ApiProperty({
    type: [String],
    description: 'Outcome values, e.g. requested, accepted, succeeded, failed',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Matches(SLUG_PATTERN, { each: true })
  outcome_values!: string[];
  @ApiProperty({ type: [CohortProfilesSignalFieldDto] })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CohortProfilesSignalFieldDto)
  fields!: CohortProfilesSignalFieldDto[];
  @ApiProperty({ type: [CohortProfilesSignalLabelDto] })
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => CohortProfilesSignalLabelDto)
  labels!: CohortProfilesSignalLabelDto[];
  @ApiProperty({ description: 'Data-class retention schedule id' })
  @IsString()
  @Length(1, 64)
  retention_class!: string;
  @ApiProperty({ minimum: 1, maximum: 400 })
  @IsInt()
  @Min(1)
  @Max(400)
  retention_days!: number;
  @ApiProperty({ description: 'Alert owner role (no personal data)' })
  @IsString()
  @Length(1, 128)
  alert_owner!: string;
  @ApiProperty() @IsString() @Length(1, 256) runbook_ref!: string;
  @ApiProperty({
    minimum: 60,
    maximum: 604800,
    description: 'State age after which absence alerts',
  })
  @IsInt()
  @Min(60)
  @Max(604_800)
  missing_signal_after_seconds!: number;
}

export class CohortProfilesJourneyParamDto {
  @ApiProperty() @IsString() @Matches(SLUG_PATTERN) journey!: string;
}
