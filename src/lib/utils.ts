import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format currency with proper symbol and locale
 */
export function formatCurrency(amount: number, currency: string = "KES"): string {
  const currencyMap: Record<string, { symbol: string; locale: string }> = {
    KES: { symbol: "KSh", locale: "en-KE" },
    UGX: { symbol: "USh", locale: "en-UG" },
    TZS: { symbol: "TSh", locale: "en-TZ" },
    RWF: { symbol: "RWF", locale: "en-RW" },
    NGN: { symbol: "₦", locale: "en-NG" },
    GHS: { symbol: "GH₵", locale: "en-GH" },
    ZAR: { symbol: "R", locale: "en-ZA" },
    USD: { symbol: "$", locale: "en-US" },
    EUR: { symbol: "€", locale: "de-DE" },
  };

  const config = currencyMap[currency];

  if (config) {
    return `${config.symbol} ${amount.toLocaleString(config.locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })}`;
  }

  // Fallback for unlisted currencies using Intl.NumberFormat
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch (error) {
    // If currency code is invalid, fallback to basic formatting
    return `${currency} ${amount.toLocaleString()}`;
  }
}
