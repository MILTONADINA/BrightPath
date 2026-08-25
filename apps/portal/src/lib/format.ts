/**
 * Locale-aware formatting utilities
 * Formats currency, numbers, and dates consistently
 */
import { exactMoneyDisplayNumber } from "@/lib/exact-money";

export function formatMoney(
  amount: unknown,
  currency: string = "KES",
  locale: string = "en-KE"
): string {
  const displayAmount = exactMoneyDisplayNumber(amount);
  if (displayAmount === null) return "Amount unavailable";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(displayAmount);
}

export function formatNumber(
  value: number,
  locale: string = "en-KE"
): string {
  return new Intl.NumberFormat(locale).format(value);
}

export function formatDate(
  date: Date | string,
  locale: string = "en-KE",
  options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
  }
): string {
  const dateObj = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(locale, options).format(dateObj);
}

export function formatDateTime(
  date: Date | string,
  locale: string = "en-KE"
): string {
  return formatDate(date, locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
