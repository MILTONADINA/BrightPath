/**
 * Internationalization Formatting Utilities
 * Uses Intl API for locale-aware formatting of dates, numbers, and currency
 */

import { useTenantConfig } from "@/hooks/useTenantConfig";
import { useMemo } from "react";

export interface FormattingOptions {
  locale?: string;
  timezone?: string;
  currency?: string;
}

/**
 * Get user's locale preferences
 */
export function useFormattingOptions(): FormattingOptions {
  const { locale, currency } = useTenantConfig();

  return useMemo(() => {
    // INV-CONTRACT-004: /users/me/profile emits none of these fields; the
    // detailed tenant-config endpoint is their canonical wire payload.
    return { locale: locale.code, timezone: locale.timezone, currency: currency.code };
  }, [currency.code, locale.code, locale.timezone]);
}

/**
 * Format date using Intl.DateTimeFormat
 */
export function formatDate(
  date: Date | string | number,
  options: Intl.DateTimeFormatOptions & { locale?: string; timezone?: string } = {}
): string {
  const dateObj = typeof date === 'string' || typeof date === 'number'
    ? new Date(date)
    : date;

  const locale = options.locale || navigator.language || 'en-US';
  const timezone = options.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;

  return new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    ...options,
  }).format(dateObj);
}

/**
 * Format number using Intl.NumberFormat
 */
export function formatNumber(
  value: number,
  options: Intl.NumberFormatOptions & { locale?: string } = {}
): string {
  const locale = options.locale || navigator.language || 'en-US';

  return new Intl.NumberFormat(locale, options).format(value);
}

/**
 * Format currency using Intl.NumberFormat
 */
export function formatCurrency(
  value: number,
  options: Intl.NumberFormatOptions & { locale?: string; currency?: string } = {}
): string {
  const locale = options.locale || navigator.language || 'en-US';
  const currency = options.currency?.trim().toUpperCase();
  if (!currency) return 'Currency unavailable';

  return new Intl.NumberFormat(locale, {
    ...options,
    style: 'currency',
    currency,
  }).format(value);
}

/**
 * Format relative time (e.g., "2 hours ago")
 */
export function formatRelativeTime(
  date: Date | string | number,
  options: { locale?: string } = {}
): string {
  const dateObj = typeof date === 'string' || typeof date === 'number'
    ? new Date(date)
    : date;

  const locale = options.locale || navigator.language || 'en-US';
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

  const diff = dateObj.getTime() - Date.now();
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (Math.abs(days) > 0) {
    return rtf.format(days, 'day');
  } else if (Math.abs(hours) > 0) {
    return rtf.format(hours, 'hour');
  } else if (Math.abs(minutes) > 0) {
    return rtf.format(minutes, 'minute');
  } else {
    return rtf.format(seconds, 'second');
  }
}

/**
 * React hook for formatting utilities
 */
export function useFormatting() {
  const options = useFormattingOptions();

  return {
    formatDate: (date: Date | string | number, opts?: Intl.DateTimeFormatOptions) =>
      formatDate(date, { ...opts, locale: options.locale, timezone: options.timezone }),
    formatNumber: (value: number, opts?: Intl.NumberFormatOptions) =>
      formatNumber(value, { ...opts, locale: options.locale }),
    formatCurrency: (value: number, opts?: Intl.NumberFormatOptions) =>
      formatCurrency(value, { ...opts, locale: options.locale, currency: options.currency }),
    formatRelativeTime: (date: Date | string | number) =>
      formatRelativeTime(date, { locale: options.locale }),
    locale: options.locale,
    timezone: options.timezone,
    currency: options.currency,
  };
}
