/**
 * Multi-currency support utilities
 * Handles currency conversion and formatting
 */

import { prodConsole } from "@/lib/production-logger";
import {
  exactMoneyDisplayNumber,
  exactMoneyMinorUnits,
  formatExactMoneyMinorUnits,
  normalizeExactMoney,
  scaleExactMoneyByRatio,
  signedMoneyMinorUnits,
  sumExactMoney,
} from "@/lib/exact-money";

export const SUPPORTED_CURRENCIES = {
  USD: { symbol: '$', name: 'US Dollar', decimals: 2 },
  KES: { symbol: 'KSh', name: 'Kenyan Shilling', decimals: 2 },
  NGN: { symbol: '₦', name: 'Nigerian Naira', decimals: 2 },
  ZAR: { symbol: 'R', name: 'South African Rand', decimals: 2 },
  GHS: { symbol: '₵', name: 'Ghanaian Cedi', decimals: 2 },
  TZS: { symbol: 'TSh', name: 'Tanzanian Shilling', decimals: 2 },
  UGX: { symbol: 'USh', name: 'Ugandan Shilling', decimals: 0 },
  XAF: { symbol: 'FCFA', name: 'Central African CFA Franc', decimals: 0 },
  XOF: { symbol: 'CFA', name: 'West African CFA Franc', decimals: 0 },
  EGP: { symbol: 'E£', name: 'Egyptian Pound', decimals: 2 },
  MAD: { symbol: 'DH', name: 'Moroccan Dirham', decimals: 2 },
  ETB: { symbol: 'Br', name: 'Ethiopian Birr', decimals: 2 },
} as const;

export type Currency = keyof typeof SUPPORTED_CURRENCIES;

/**
 * Format amount with currency symbol
 */
export function formatCurrency(amount: unknown, currency: Currency): string {
  const currencyInfo = SUPPORTED_CURRENCIES[currency];
  const decimals = currencyInfo.decimals;
  const display = exactMoneyDisplayNumber(amount);
  if (display === null) return `${currencyInfo.symbol} —`;
  const formatted = display.toFixed(decimals);
  
  return `${currencyInfo.symbol} ${formatted}`;
}

/**
 * Get exchange rate from cache or API
 */
export interface ExactExchangeRate { numerator: string; denominator: string }

function exactRate(value: unknown): string | null {
  const text = typeof value === 'number' && Number.isFinite(value) ? String(value) : value;
  return typeof text === 'string' && /^\d+(?:\.\d+)?$/.test(text) && !/^0(?:\.0+)?$/.test(text)
    ? text
    : null;
}

export async function getExchangeRate(
  from: Currency,
  to: Currency,
  date?: Date
): Promise<ExactExchangeRate> {
  if (from === to) return { numerator: '1', denominator: '1' };

  // In production, this would fetch from a real API like exchangerate-api.com
  // For now, we'll use cached rates from the database
  
  const effectiveDate = date || new Date();
  const dateStr = effectiveDate.toISOString().split('T')[0];

  // Try to get rate from database via central API client
  const { backendApi } = await import('@/lib/api/backend-api-client');
  const { data } = await backendApi.get('/currency-rates', { params: { from, to, date: dateStr } })
    .then(res => ({ data: res.data }))
    .catch(() => ({ data: null }));

  const apiRate = exactRate(data?.rate);
  if (apiRate) {
    return { numerator: apiRate, denominator: '1' };
  }

  // Fallback to approximate rates (should be updated regularly in production)
  const approximateRates: Record<string, Record<string, string>> = {
    USD: {
      KES: '129.5', NGN: '825', ZAR: '18.5', GHS: '12',
      TZS: '2580', UGX: '3700', XAF: '605', XOF: '605',
      EGP: '30.9', MAD: '9.9', ETB: '55',
    },
  };

  // Calculate cross rate if needed
  if (approximateRates[from]?.[to]) {
    return { numerator: approximateRates[from][to], denominator: '1' };
  } else if (approximateRates[to]?.[from]) {
    return { numerator: '1', denominator: approximateRates[to][from] };
  } else if (approximateRates.USD[from] && approximateRates.USD[to]) {
    // Convert through USD
    return {
      numerator: approximateRates.USD[to],
      denominator: approximateRates.USD[from],
    };
  }

  prodConsole.warn(`No exchange rate found for ${from} to ${to}, using 1:1`);
  return { numerator: '1', denominator: '1' };
}

/**
 * Convert amount from one currency to another
 */
export async function convertCurrency(
  amount: unknown,
  from: Currency,
  to: Currency,
  date?: Date
): Promise<string> {
  const rate = await getExchangeRate(from, to, date);
  const converted = scaleExactMoneyByRatio(amount, rate.numerator, rate.denominator);
  if (converted === null) throw new Error('Invalid exact currency conversion');
  return converted;
}

/**
 * Format amount for display with proper decimals
 */
export function formatAmount(amount: unknown, currency: Currency): string {
  const currencyInfo = SUPPORTED_CURRENCIES[currency];
  const display = exactMoneyDisplayNumber(amount);
  if (display === null) throw new Error('Invalid amount format');
  return display.toFixed(currencyInfo.decimals);
}

/**
 * Parse amount string to number
 */
export function parseAmount(amountStr: string, currency: Currency): string {
  const cleaned = amountStr.replace(/[^0-9.-]/g, '');
  const amount = normalizeExactMoney(cleaned);
  if (amount === null) {
    throw new Error('Invalid amount format');
  }

  const currencyInfo = SUPPORTED_CURRENCIES[currency];
  const minor = exactMoneyMinorUnits(amount);
  if (currencyInfo.decimals === 0 && minor !== null && minor % 100n !== 0n) {
    throw new Error(`${currency} does not accept fractional major units`);
  }
  return amount;
}

/**
 * Get currency symbol
 */
export function getCurrencySymbol(currency: Currency): string {
  return SUPPORTED_CURRENCIES[currency]?.symbol || currency;
}

/**
 * Validate currency code
 */
export function isValidCurrency(code: string): code is Currency {
  return code in SUPPORTED_CURRENCIES;
}

/**
 * Calculate total in base currency (USD) for mixed currency amounts
 */
export async function calculateTotalInBaseCurrency(
  amounts: Array<{ amount: string; currency: Currency }>
): Promise<string> {
  const converted: string[] = [];

  for (const item of amounts) {
    converted.push(await convertCurrency(item.amount, item.currency, 'USD'));
  }

  return sumExactMoney(converted, 'base currency total');
}

/**
 * Format for accounting (show negative as parentheses)
 */
export function formatAccounting(amount: unknown, currency: Currency): string {
  const minor = signedMoneyMinorUnits(amount);
  if (minor === null) return `${SUPPORTED_CURRENCIES[currency].symbol} —`;
  const formatted = formatCurrency(formatExactMoneyMinorUnits(minor < 0n ? -minor : minor), currency);
  return minor < 0n ? `(${formatted})` : formatted;
}
