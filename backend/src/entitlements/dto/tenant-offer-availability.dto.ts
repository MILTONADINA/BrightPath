import { ApiProperty } from '@nestjs/swagger';

/** One approved, eligible offer presented to the tenant (FR-008). */
export class TenantCommercialOfferDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  plan_id!: string;

  @ApiProperty({ type: 'integer', minimum: 1 })
  version!: number;

  @ApiProperty({ description: 'ISO 3166-1 alpha-2 country code' })
  country_code!: string;

  @ApiProperty({ description: 'ISO 4217 currency code' })
  currency!: string;

  @ApiProperty({ type: 'integer', minimum: 0, description: 'Minor units' })
  price_minor!: number;

  @ApiProperty()
  tax_code!: string;

  @ApiProperty()
  cohort!: string;

  @ApiProperty({ type: 'string', format: 'date-time' })
  valid_from!: Date;

  @ApiProperty({ type: 'string', format: 'date-time' })
  valid_to!: Date;
}

/**
 * FR-009 / FR-008 (BP-SAAS-CATALOG-001): the tenant-facing offer read. With no
 * approved, eligible offer for the tenant the state is `unavailable` and no
 * plan, price, trial or feature is listed.
 */
export class TenantOfferAvailabilityDto {
  @ApiProperty({
    enum: ['available', 'unavailable'],
    description: 'Whether an approved offer is eligible for this tenant',
  })
  state!: 'available' | 'unavailable';

  @ApiProperty({
    type: () => [TenantCommercialOfferDto],
    description:
      'Approved, eligible offers for this tenant (at most 100); always empty while unavailable',
  })
  offers!: TenantCommercialOfferDto[];
}
