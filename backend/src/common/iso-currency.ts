/** Canonical currency catalog used at every authoritative storage boundary. */
const AFRICAN_AND_PLATFORM_FALLBACK = [
  'AOA',
  'BIF',
  'BWP',
  'CDF',
  'CVE',
  'DJF',
  'DZD',
  'EGP',
  'ERN',
  'ETB',
  'EUR',
  'GBP',
  'GHS',
  'GMD',
  'GNF',
  'KES',
  'KMF',
  'LRD',
  'LSL',
  'LYD',
  'MAD',
  'MGA',
  'MRU',
  'MUR',
  'MWK',
  'MZN',
  'NAD',
  'NGN',
  'RWF',
  'SCR',
  'SDG',
  'SLE',
  'SOS',
  'SSP',
  'STN',
  'SZL',
  'TND',
  'TZS',
  'UGX',
  'USD',
  'XAF',
  'XOF',
  'ZAR',
  'ZMW',
  'ZWG',
] as const;

type IntlWithCurrencyCatalog = typeof Intl & {
  supportedValuesOf?: (key: 'currency') => string[];
};

const runtimeCatalog = (Intl as IntlWithCurrencyCatalog).supportedValuesOf?.(
  'currency',
);

export const SUPPORTED_ISO_4217_CURRENCIES = Object.freeze(
  [
    ...new Set([...(runtimeCatalog ?? []), ...AFRICAN_AND_PLATFORM_FALLBACK]),
  ].sort(),
);

const SUPPORTED = new Set<string>(SUPPORTED_ISO_4217_CURRENCIES);

export function normalizeCurrencyCode(value: string): string {
  return value.trim().toUpperCase();
}

export function isSupportedCurrencyCode(value: string): boolean {
  return SUPPORTED.has(normalizeCurrencyCode(value));
}
