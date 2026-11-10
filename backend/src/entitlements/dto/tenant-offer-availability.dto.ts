import { ApiProperty } from '@nestjs/swagger';

/**
 * FR-009 (BP-SAAS-CATALOG-001): the tenant-facing offer read. With no approved,
 * versioned commercial offer for the tenant, the state is `unavailable` and no
 * plan, price, trial or feature is listed. Offers are added here only when the
 * approved offer catalogue (FR-008) exists.
 */
export class TenantOfferAvailabilityDto {
  @ApiProperty({
    enum: ['unavailable'],
    description: 'No approved commercial offer is available for this tenant',
  })
  state!: 'unavailable';

  @ApiProperty({
    type: 'array',
    items: { type: 'object' },
    description:
      'Approved offers for this tenant; always empty while unavailable',
  })
  offers!: unknown[];
}
