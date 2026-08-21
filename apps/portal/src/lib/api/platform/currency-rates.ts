/**
 * Platform FX reference rates — the `currency_rates` table.
 *
 * This is the SAME table PlatformRevenueFxService converts every tenant's
 * revenue with. The Currency & Localization screen used to keep its own copy:
 * nine hand-typed `rate_to_usd` numbers seeded straight into component state
 * and persisted to `platform_settings` by "Save Changes", so the platform
 * displayed one set of rates and converted with another (usually none at all,
 * since nothing ever wrote `currency_rates`).
 */

import { backendApi } from '../backend-api-client';

export interface PlatformCurrencyRate {
  from: string;
  to: string;
  /** `Decimal(10,6)` — a STRING, so no digit is lost to a float round-trip. */
  rate: string;
  /** `@db.Date` — a calendar day, `YYYY-MM-DD`. */
  effective_date: string;
}

/**
 * Latest stored rate for every base currency into `to`. An empty array means
 * no rate has ever been recorded — render that, never a plausible number.
 */
export async function fetchLatestCurrencyRates(
  to: string,
): Promise<PlatformCurrencyRate[]> {
  const { data } = await backendApi.get<PlatformCurrencyRate[]>(
    '/currency-rates/latest',
    { params: { to } },
  );
  return data ?? [];
}

/** Record one reference rate (PLATFORM_ADMIN). */
export async function saveCurrencyRate(input: {
  from: string;
  to: string;
  rate: string;
  effective_date?: string;
}): Promise<PlatformCurrencyRate> {
  const { data } = await backendApi.put<PlatformCurrencyRate>(
    '/currency-rates',
    input,
  );
  return data;
}
