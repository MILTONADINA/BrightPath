// P8 66: a period is priced from the approved price list and region map in
// force at its start, so a later version applies from the next period.
import type { BillingSql } from './billing-database';
import type { BillingPricePort } from './billing-period.ports';
import type { PriceSnapshot } from './billing-period.types';
import { refuse } from './billing-period.types';

interface Found {
  version: number;
  region_version: number;
  region: string;
  cadence: string;
  currency: string;
  rate_minor: string;
  minimum_minor: string;
  effective_at: Date;
}

export class PriceListBillingPrices implements BillingPricePort {
  constructor(private readonly sql: BillingSql) {}

  async at(country: string, startsAt: string): Promise<PriceSnapshot> {
    // Only approved versions; an unapproved publication is never read.
    const result = await this.sql.query<Found>(
      `WITH map AS (
         SELECT v.version, v.payload->>$1 AS region
         FROM public.platform_region_map_versions v
         JOIN public.platform_price_approvals a ON a.kind='region_map' AND a.version_id=v.id
         WHERE v.effective_at <= $2 ORDER BY v.effective_at DESC LIMIT 1),
       list AS (
         SELECT v.version, v.effective_at, v.payload
         FROM public.platform_price_list_versions v
         JOIN public.platform_price_approvals a ON a.kind='price_list' AND a.version_id=v.id
         WHERE v.effective_at <= $2 ORDER BY v.effective_at DESC LIMIT 1)
       SELECT list.version, map.version AS region_version, map.region,
         list.payload->map.region->>'period' AS cadence,
         list.payload->map.region->>'currency' AS currency,
         list.payload->map.region->>'unit_minor' AS rate_minor,
         list.payload->map.region->>'minimum_minor' AS minimum_minor,
         list.effective_at
       FROM map CROSS JOIN list`,
      [country, startsAt],
    );
    const row = result.rows[0];
    if (
      !row?.region ||
      !row.currency ||
      !row.rate_minor ||
      !row.minimum_minor ||
      (row.cadence !== 'term' && row.cadence !== 'month')
    )
      refuse('BILLING_PRICE_UNAVAILABLE');
    return {
      version: `price-list-v${row.version}`,
      regionVersion: `region-map-v${row.region_version}`,
      region: row.region,
      country,
      cadence: row.cadence,
      currency: row.currency,
      rateMinor: row.rate_minor,
      minimumMinor: row.minimum_minor,
      effectiveAt: new Date(row.effective_at).toISOString(),
      tax: { status: 'undetermined', rate: null },
    };
  }
}
