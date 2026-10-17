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
import { requireArray, requireExactWireRate, requireRecord } from './exact-response';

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
  const { data } = await backendApi.get<unknown>(
    '/currency-rates/latest',
    { params: { to } },
  );
  return requireArray(data, 'currency rates response').map((item, index) => {
    const field = `currency rates response[${index}]`;
    const row = requireRecord(item, field);
    return {
      ...row,
      rate: requireExactWireRate(row.rate, `${field}.rate`),
    } as unknown as PlatformCurrencyRate;
  });
}

/**
 * The unit every stored rate must be QUOTED INTO, asked of the backend rather
 * than restated here.
 *
 * The first version of this screen declared `RATE_QUOTE_CURRENCY = "USD"` while
 * PlatformRevenueFxService looks up `X -> KES`. Every rate an operator typed
 * was therefore written into a pair nothing ever queries, and every non-KES
 * tenant stayed excluded from the platform revenue total — with only a server
 * WARN to say so. A constant copied across a wire is a constant that drifts.
 */
export async function fetchReportingCurrency(): Promise<string> {
  const { data } = await backendApi.get<{ currency: string }>(
    '/currency-rates/reporting-currency',
  );
  const code =
    typeof data?.currency === 'string' ? data.currency.trim().toUpperCase() : '';
  if (!/^[A-Z]{3}$/.test(code)) {
    throw new Error('Platform reporting currency is unavailable');
  }
  return code;
}

/** Record one reference rate (PLATFORM_ADMIN). */
export async function saveCurrencyRate(input: {
  from: string;
  to: string;
  rate: string;
  effective_date?: string;
}): Promise<PlatformCurrencyRate> {
  const { data } = await backendApi.put<unknown>(
    '/currency-rates',
    input,
  );
  const row = requireRecord(data, 'saved currency rate response');
  return {
    ...row,
    rate: requireExactWireRate(row.rate, 'saved currency rate response.rate'),
  } as unknown as PlatformCurrencyRate;
}
