/**
 * Multi-currency support utilities
 * Handles currency conversion and formatting
 */

import { prodConsole } from "@/lib/production-logger";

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
export function formatCurrency(amount: number, currency: Currency): string {
  const currencyInfo = SUPPORTED_CURRENCIES[currency];
  const decimals = currencyInfo.decimals;
  const formatted = amount.toFixed(decimals);
  
  return `${currencyInfo.symbol} ${formatted}`;
}

/**
 * Get exchange rate from cache or API
 */
export async function getExchangeRate(
  from: Currency,
  to: Currency,
  date?: Date
): Promise<number> {
  if (from === to) return 1;

  // In production, this would fetch from a real API like exchangerate-api.com
  // For now, we'll use cached rates from the database
  
  const effectiveDate = date || new Date();
  const dateStr = effectiveDate.toISOString().split('T')[0];

  // Try to get rate from database via central API client
  const { backendApi } = await import('@/lib/api/backend-api-client');
  const { data } = await backendApi.get('/currency-rates', { params: { from, to, date: dateStr } })
    .then(res => ({ data: res.data }))
    .catch(() => ({ data: null }));

  if (data?.rate) {
    return data.rate;
  }

  // Fallback to approximate rates (should be updated regularly in production)
  const approximateRates: Record<string, Record<string, number>> = {
    USD: {
      KES: 129.5,
      NGN: 825.0,
      ZAR: 18.5,
      GHS: 12.0,
      TZS: 2580.0,
      UGX: 3700.0,
      XAF: 605.0,
      XOF: 605.0,
      EGP: 30.9,
      MAD: 9.9,
      ETB: 55.0,
    },
  };

  // Calculate cross rate if needed
  if (approximateRates[from]?.[to]) {
    return approximateRates[from][to];
  } else if (approximateRates[to]?.[from]) {
    return 1 / approximateRates[to][from];
  } else if (approximateRates.USD[from] && approximateRates.USD[to]) {
    // Convert through USD
    return approximateRates.USD[to] / approximateRates.USD[from];
  }

  prodConsole.warn(`No exchange rate found for ${from} to ${to}, using 1:1`);
  return 1;
}

/**
 * Convert amount from one currency to another
 */
export async function convertCurrency(
  amount: number,
  from: Currency,
  to: Currency,
  date?: Date
): Promise<number> {
  const rate = await getExchangeRate(from, to, date);
  return amount * rate;
}

/**
 * Format amount for display with proper decimals
 */
export function formatAmount(amount: number, currency: Currency): string {
  const currencyInfo = SUPPORTED_CURRENCIES[currency];
  return amount.toFixed(currencyInfo.decimals);
}

/**
 * Parse amount string to number
 */
export function parseAmount(amountStr: string, currency: Currency): number {
  const cleaned = amountStr.replace(/[^0-9.-]/g, '');
  const amount = parseFloat(cleaned);
  
  if (isNaN(amount)) {
    throw new Error('Invalid amount format');
  }

  const currencyInfo = SUPPORTED_CURRENCIES[currency];
  return parseFloat(amount.toFixed(currencyInfo.decimals));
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
  amounts: Array<{ amount: number; currency: Currency }>
): Promise<number> {
  let total = 0;

  for (const item of amounts) {
    const converted = await convertCurrency(item.amount, item.currency, 'USD');
    total += converted;
  }

  return total;
}

/**
 * Format for accounting (show negative as parentheses)
 */
export function formatAccounting(amount: number, currency: Currency): string {
  const formatted = formatCurrency(Math.abs(amount), currency);
  return amount < 0 ? `(${formatted})` : formatted;
}
