import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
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
  MinLength,
  ValidateNested,
} from 'class-validator';
import { IsRuleConfigShape } from './rule-config-shape.validator';

export const PLAN_CATALOGUE_KINDS = [
  'features',
  'parameters',
  'addons',
  'pricing-rules',
] as const;
export type PlanCatalogueKind = (typeof PLAN_CATALOGUE_KINDS)[number];

export const PRICING_RULE_TYPES = [
  'institution_multiplier',
  'multi_school',
  'annual_prepay',
] as const;

/** PLC-3: an exact non-negative amount with at most two places. */
const AMOUNT = /^\d{1,13}(\.\d{1,2})?$/;
const KEY = /^[a-z][a-z0-9_]{0,63}$/;

class CatalogueIntentDto {
  @ApiProperty({ format: 'uuid', description: 'Caller-named record id' })
  @IsUUID()
  id!: string;
}

class NamedEntryDto extends CatalogueIntentDto {
  @ApiProperty()
  @Matches(KEY)
  key!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;
}

export class CreatePlanFeatureDto extends NamedEntryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  category?: string;

  @ApiProperty({ example: '1500.00' })
  @IsString()
  @Matches(AMOUNT)
  base_price!: string;
}

export class CreatePlanAddonDto extends NamedEntryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiProperty({ example: '250.00' })
  @IsString()
  @Matches(AMOUNT)
  price!: string;
}

export class PlanParameterTierDto {
  @ApiProperty()
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  min!: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  max!: number;

  @ApiProperty({ example: '8.50' })
  @IsString()
  @Matches(AMOUNT)
  price_per_unit!: string;
}

export class CreatePlanParameterDto extends NamedEntryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  unit?: string;

  @ApiProperty({ type: [PlanParameterTierDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PlanParameterTierDto)
  pricing_tiers!: PlanParameterTierDto[];
}

export class CreatePlanPricingRuleDto extends CatalogueIntentDto {
  @ApiProperty({ enum: PRICING_RULE_TYPES })
  @IsIn(PRICING_RULE_TYPES)
  rule_type!: (typeof PRICING_RULE_TYPES)[number];

  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  @IsRuleConfigShape()
  config!: Record<string, unknown>;
}

export class PlanCataloguePageQueryDto {
  @ApiPropertyOptional({ default: 25, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class PlanCatalogueEntryDto {
  @ApiProperty() id!: string;
  @ApiProperty() is_active!: boolean;
  @ApiPropertyOptional() key?: string;
  @ApiPropertyOptional() name?: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  category?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) unit?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) price?: string | null;
  @ApiPropertyOptional({ type: 'array', items: { type: 'object' } })
  pricing_tiers?: unknown;
  @ApiPropertyOptional() rule_type?: string;
  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  config?: unknown;
}

export class PlanCataloguePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [PlanCatalogueEntryDto] })
  items!: PlanCatalogueEntryDto[];

  @ApiProperty({ type: String, nullable: true })
  next_after!: string | null;
}

export class CreatePlanInstanceDto extends CatalogueIntentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  plan_definition_id!: string;

  @ApiProperty({ enum: ['monthly', 'yearly'] })
  @IsIn(['monthly', 'yearly'])
  billing_cycle!: 'monthly' | 'yearly';
}

export class PlanInstanceDto {
  @ApiProperty() id!: string;
  @ApiProperty() tenant_id!: string;
  @ApiProperty({ type: String, nullable: true })
  plan_definition_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) status!: string | null;
  @ApiProperty({ type: String, nullable: true }) billing_cycle!: string | null;
}

export class PlanInstancePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [PlanInstanceDto] })
  items!: PlanInstanceDto[];

  @ApiProperty({ type: String, nullable: true })
  next_after!: string | null;
}
