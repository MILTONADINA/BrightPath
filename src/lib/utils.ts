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
  };

  const config = currencyMap[currency] || { symbol: currency, locale: "en-US" };
  
  return `${config.symbol} ${amount.toLocaleString(config.locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}
