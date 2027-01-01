import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { OFFER_BILLING_PERIODS } from './commercial-offer.dto';

/** BP-SAAS-ACTIVATE-001 supporting read: at most 100 choices per read. */
export class TenancyLifecycleActivationOffersQueryDto {
  @ApiPropertyOptional({ default: 100, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** One approved, current offer the operator may present as terms. */
export class TenancyLifecycleActivationOfferDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  offer_key!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty()
  plan_code!: string;

  @ApiProperty({ format: 'uuid', description: 'The one addressed tenant' })
  eligible_tenant_id!: string;

  @ApiProperty({ type: String, nullable: true, description: 'Always null' })
  cohort!: string | null;

  @ApiProperty({ example: 'KE' })
  country_code!: string;

  @ApiProperty({ example: 'KES' })
  currency!: string;

  @ApiProperty({ description: 'Exact decimal string; "0" is no-charge' })
  price_amount!: string;

  @ApiProperty({ enum: OFFER_BILLING_PERIODS })
  billing_period!: string;

  @ApiProperty()
  tax_code!: string;

  @ApiProperty({ description: 'Exact decimal string' })
  tax_rate!: string;

  @ApiProperty({ type: Object })
  entitlements!: Record<string, unknown>;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Feature key to the published feature version it names',
  })
  feature_versions!: Record<string, unknown>;

  @ApiProperty({ type: Number, nullable: true })
  trial_days!: number | null;

  @ApiProperty({ type: String, nullable: true })
  trial_conversion!: string | null;

  @ApiProperty({ description: 'Written-terms record the offer cites' })
  terms_ref!: string;

  @ApiProperty({ enum: ['approved'] })
  state!: string;

  @ApiProperty({ format: 'uuid' })
  authored_by!: string;

  @ApiProperty({ format: 'uuid' })
  approved_by!: string;

  @ApiProperty({ format: 'date-time' })
  approved_at!: string;

  @ApiProperty({ format: 'date-time' })
  valid_from!: string;

  @ApiProperty({ format: 'date-time' })
  valid_to!: string;

  @ApiProperty({
    format: 'date-time',
    description:
      'Entitlement end copied to the tenant subscription on activation (always set on a choice)',
  })
  entitlement_ends_at!: string;

  @ApiProperty({
    description: 'sha256 terms digest to present unaltered on activation',
  })
  terms_digest!: string;
}

export class TenancyLifecycleActivationOffersDto {
  @ApiProperty({
    enum: ['STATIC_BOUNDED'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): one bounded whole-set read of a versioned catalogue',
  })
  pagination!: 'STATIC_BOUNDED';
  @ApiProperty({ type: [TenancyLifecycleActivationOfferDto] })
  items!: TenancyLifecycleActivationOfferDto[];

  @ApiProperty({
    description: 'True when more approved versions exist than one read returns',
  })
  truncated!: boolean;
}

/** One offer a trial may start from: the entitlement end may be absent. */
export class TenancyLifecycleTrialOfferDto extends OmitType(
  TenancyLifecycleActivationOfferDto,
  ['entitlement_ends_at'] as const,
) {
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  entitlement_ends_at!: string | null;
}

export class TenancyLifecycleTrialOffersDto {
  @ApiProperty({ enum: ['STATIC_BOUNDED'] }) pagination!: 'STATIC_BOUNDED';
  @ApiProperty({ type: [TenancyLifecycleTrialOfferDto] })
  items!: TenancyLifecycleTrialOfferDto[];
  @ApiProperty() truncated!: boolean;
}
