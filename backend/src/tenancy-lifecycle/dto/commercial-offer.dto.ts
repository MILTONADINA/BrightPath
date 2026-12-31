import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNumberString,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateBy,
} from 'class-validator';

const INTENT_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const DECIMAL_PATTERN = /^\d{1,12}(\.\d{1,2})?$/;
const RATE_PATTERN = /^\d(\.\d{1,4})?$/;

/** PROVISIONAL (feature 36 FR-008.b): one level only, no nested value. */
function HasOnlyScalarValues(): PropertyDecorator {
  return ValidateBy({
    name: 'hasOnlyScalarValues',
    validator: {
      validate: (value: unknown) =>
        Object.values((value ?? {}) as object).every((entry) =>
          ['boolean', 'number', 'string'].includes(typeof entry),
        ),
      defaultMessage: () =>
        'each entitlement must be a boolean, a number or a string',
    },
  });
}

export const OFFER_BILLING_PERIODS = ['agreement', 'month', 'year'] as const;
export const OFFER_TRIAL_CONVERSIONS = ['none'] as const;

/** BP-SAAS-CATALOG-001: one versioned plan/price/currency/tax/eligibility draft. */
export class TenancyLifecycleCreateOfferDto {
  @ApiProperty({ description: 'Stable offer key; versions increment per key' })
  @Matches(/^[a-z0-9][a-z0-9-]{1,62}$/)
  offer_key!: string;

  @ApiProperty()
  @IsString()
  @Length(1, 100)
  plan_code!: string;

  @ApiProperty({
    description: 'The single eligible tenant (no wildcard eligibility)',
  })
  @IsUUID()
  eligible_tenant_id!: string;

  @ApiProperty({ example: 'KE' })
  @Matches(/^[A-Z]{2}$/)
  country_code!: string;

  @ApiProperty({ example: 'KES' })
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @ApiProperty({
    description:
      'Exact decimal string; 0 only for an approved no-charge agreement',
  })
  @IsNumberString()
  @Matches(DECIMAL_PATTERN)
  price_amount!: string;

  @ApiProperty({ enum: OFFER_BILLING_PERIODS })
  @IsIn(OFFER_BILLING_PERIODS)
  billing_period!: (typeof OFFER_BILLING_PERIODS)[number];

  @ApiProperty()
  @IsString()
  @Length(1, 50)
  tax_code!: string;

  @ApiProperty({ description: 'Decimal rate string, e.g. 0.16' })
  @Matches(RATE_PATTERN)
  tax_rate!: string;

  @ApiProperty({ description: 'Operation entitlements granted by these terms' })
  @IsObject()
  @HasOnlyScalarValues()
  entitlements!: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Approved trial length; absent means no trial',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(366)
  trial_days?: number;

  @ApiPropertyOptional({ enum: OFFER_TRIAL_CONVERSIONS })
  @IsOptional()
  @IsIn(OFFER_TRIAL_CONVERSIONS)
  trial_conversion?: (typeof OFFER_TRIAL_CONVERSIONS)[number];

  @ApiProperty({
    description: 'OWNER-COMMERCIAL-001 written-terms record the offer cites',
  })
  @IsString()
  @Length(3, 200)
  terms_ref!: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString({ strict: true })
  valid_from!: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString({ strict: true })
  valid_to!: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'Entitlement end activation copies to the tenant subscription; an offer without one cannot be activated',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  entitlement_ends_at?: string;

  @ApiProperty()
  @Matches(INTENT_PATTERN)
  intent_id!: string;
}

/** Presenting an offer as terms: id, version and digest must all match. */
export class TenancyLifecyclePresentOfferDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  offer_id!: string;

  @ApiProperty({ maximum: 2147483647 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  offer_version!: number;

  @ApiProperty({ description: 'sha256 terms digest returned with the offer' })
  @Matches(/^[a-f0-9]{64}$/)
  terms_digest!: string;

  @ApiProperty()
  @Matches(INTENT_PATTERN)
  intent_id!: string;
}

/** BP-SAAS-ACTIVATE-001: activation from approved terms plus collection evidence. */
export class TenancyLifecycleActivateDto extends TenancyLifecyclePresentOfferDto {
  @ApiPropertyOptional({
    description: 'Collection evidence reference for a charged offer',
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  evidence_ref?: string;
}

export class TenancyLifecycleListOffersQueryDto {
  @ApiPropertyOptional({ default: 25, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor (last id)',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class TenancyLifecycleApproveOfferDto {
  @ApiProperty()
  @Matches(INTENT_PATTERN)
  intent_id!: string;
}
