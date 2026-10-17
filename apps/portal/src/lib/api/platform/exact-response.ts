import {
  EXACT_MONEY_PATTERN,
  normalizeExactMoney,
} from '@/lib/exact-money';

/** A backend money value must arrive as an exact decimal string, never JSON number. */
export function requireExactWireMoney(value: unknown, field: string): string {
  if (typeof value !== 'string' || !EXACT_MONEY_PATTERN.test(value)) {
    throw new Error(`${field} is not an exact decimal string`);
  }
  const normalized = normalizeExactMoney(value);
  if (normalized === null) {
    throw new Error(`${field} is not an exact decimal string`);
  }
  return normalized;
}

/** `currency_rates.rate` is Decimal(10,6), so it has a wider scale than money. */
export function requireExactWireRate(value: unknown, field: string): string {
  if (
    typeof value !== 'string' ||
    !/^(?:0|[1-9]\d{0,3})(?:\.\d{1,6})?$/.test(value) ||
    !/[1-9]/.test(value)
  ) {
    throw new Error(`${field} is not an exact positive decimal rate`);
  }
  return value;
}

export function requireRecord(
  value: unknown,
  field: string,
): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${field} is malformed`);
  }
  return value as Record<string, unknown>;
}

export function requireArray(value: unknown, field: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${field} is malformed`);
  return value;
}

export interface ExactCurrencyBucket {
  currency: string;
  revenue: string;
}

export function requireCurrencyBuckets(
  value: unknown,
  field: string,
): ExactCurrencyBucket[] {
  return requireArray(value, field).map((item, index) => {
    const row = requireRecord(item, `${field}[${index}]`);
    if (typeof row.currency !== 'string' || !/^[A-Z]{3}$/.test(row.currency)) {
      throw new Error(`${field}[${index}].currency is malformed`);
    }
    return {
      currency: row.currency,
      revenue: requireExactWireMoney(
        row.revenue,
        `${field}[${index}].revenue`,
      ),
    };
  });
}
