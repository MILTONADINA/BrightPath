import { formatCurrency as formatMoneyByCode } from '@/lib/utils';

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
  decimals: number;
  position: 'before' | 'after';
}

export interface PhoneConfig {
  country_code: string;
  dial_code: string;
  format: string;
  validation_regex: string;
  example: string;
}

export interface LocaleConfig {
  code: string;
  language: string;
  date_format: string;
  time_format: '12h' | '24h';
  first_day_of_week: 0 | 1;
  timezone: string;
}

export interface GradingConfig {
  system: 'percentage' | 'gpa' | 'letter' | 'custom';
  scale_min: number;
  scale_max: number;
  passing_grade: number;
  grade_labels: Array<{
    min: number;
    max: number;
    label: string;
    description: string;
  }>;
}

export interface TenantConfig {
  currency: CurrencyConfig;
  phone: PhoneConfig;
  locale: LocaleConfig;
  grading: GradingConfig;
}

/** Defaults are applied only after an authoritative config read succeeds. */
export const DEFAULT_CONFIG: TenantConfig = {
  currency: { code: 'KES', symbol: 'KSh', name: 'Kenyan Shilling', decimals: 2, position: 'before' },
  phone: {
    country_code: 'KE', dial_code: '+254', format: '+254 XXX XXX XXX',
    validation_regex: '^\\+254[17]\\d{8}$', example: '+254712345678',
  },
  locale: {
    code: 'en-KE', language: 'en', date_format: 'DD/MM/YYYY', time_format: '24h',
    first_day_of_week: 1, timezone: 'Africa/Nairobi',
  },
  grading: {
    system: 'percentage', scale_min: 0, scale_max: 100, passing_grade: 50,
    grade_labels: [
      { min: 80, max: 100, label: 'A', description: 'Excellent' },
      { min: 70, max: 79, label: 'B', description: 'Very Good' },
      { min: 60, max: 69, label: 'C', description: 'Good' },
      { min: 50, max: 59, label: 'D', description: 'Satisfactory' },
      { min: 0, max: 49, label: 'E', description: 'Fail' },
    ],
  },
};

/** Neutral values prevent a pending/outage state from impersonating Kenya. */
export const UNAVAILABLE_CONFIG: TenantConfig = {
  currency: { code: 'XXX', symbol: '¤', name: 'Unavailable', decimals: 2, position: 'before' },
  phone: { country_code: '', dial_code: '', format: '', validation_regex: '(?!)', example: '' },
  locale: {
    code: 'und', language: 'und', date_format: 'YYYY-MM-DD', time_format: '24h',
    first_day_of_week: 1, timezone: 'UTC',
  },
  grading: {
    system: 'custom', scale_min: 0, scale_max: 0, passing_grade: Number.POSITIVE_INFINITY,
    grade_labels: [],
  },
};

const ISO_CURRENCY_CODE = /^[A-Z]{3}$/;
const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function symbolForCode(code: string): string {
  const symbol = formatMoneyByCode(0, code).replace(/[\p{N}\p{Zs}\p{Cf}.,]/gu, '');
  return symbol || code;
}

function asIsoCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return ISO_CURRENCY_CODE.test(code) ? code : null;
}

function currencyFromCode(code: string): CurrencyConfig {
  if (code === DEFAULT_CONFIG.currency.code) return DEFAULT_CONFIG.currency;
  return { ...DEFAULT_CONFIG.currency, code, symbol: symbolForCode(code), name: code };
}

function normalizeCurrency(raw: unknown): CurrencyConfig {
  const directCode = asIsoCode(raw);
  if (directCode) return currencyFromCode(directCode);
  if (isPlainObject(raw)) {
    const nestedCode = asIsoCode(raw.code);
    const base = nestedCode ? currencyFromCode(nestedCode) : DEFAULT_CONFIG.currency;
    return { ...base, ...(raw as Partial<CurrencyConfig>) };
  }
  return DEFAULT_CONFIG.currency;
}

function mergeSection<T>(defaults: T, raw: unknown): T {
  return isPlainObject(raw) ? { ...defaults, ...(raw as Partial<T>) } : defaults;
}

function normalizeLocale(raw: unknown, flat: Record<string, unknown>): LocaleConfig {
  const base = mergeSection(DEFAULT_CONFIG.locale, raw);
  const stringValue = (value: unknown) =>
    typeof value === 'string' && value.trim() ? value.trim() : undefined;
  return {
    ...base,
    timezone: stringValue(flat.timezone) ?? base.timezone,
    language: stringValue(flat.language) ?? base.language,
    date_format: stringValue(flat.date_format) ?? base.date_format,
  };
}

export function normalizeTenantConfig(raw: unknown): TenantConfig {
  const config = isPlainObject(raw) ? raw : {};
  return {
    currency: normalizeCurrency(config.currency),
    phone: mergeSection(DEFAULT_CONFIG.phone, config.phone),
    locale: normalizeLocale(config.locale, config),
    grading: mergeSection(DEFAULT_CONFIG.grading, config.grading),
  };
}
