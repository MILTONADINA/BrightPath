/**
 * Timezone & School Calendar Normalization
 * Normalizes times to tenant timezone and handles DST
 */

import { useAuth } from "@/contexts/AuthContext";
import { useMemo } from "react";

/**
 * Get tenant timezone from profile or default
 */
export function useTenantTimezone(): string {
  const { profile } = useAuth();

  return useMemo(() => {
    // Note: 'timezone' property may not exist on Profile type yet
    // This is prepared for future schema updates
    return (profile as any)?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  }, [profile]);
}

/**
 * Normalize date to tenant timezone
 */
export function normalizeToTenantTimezone(
  date: Date | string | number,
  timezone: string
): Date {
  const dateObj = typeof date === 'string' || typeof date === 'number'
    ? new Date(date)
    : date;

  // Get date in target timezone
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(dateObj);
  const year = parseInt(parts.find(p => p.type === 'year')?.value || '0');
  const month = parseInt(parts.find(p => p.type === 'month')?.value || '0') - 1;
  const day = parseInt(parts.find(p => p.type === 'day')?.value || '0');
  const hour = parseInt(parts.find(p => p.type === 'hour')?.value || '0');
  const minute = parseInt(parts.find(p => p.type === 'minute')?.value || '0');
  const second = parseInt(parts.find(p => p.type === 'second')?.value || '0');

  return new Date(year, month, day, hour, minute, second);
}

/**
 * Format date in tenant timezone
 */
export function formatInTenantTimezone(
  date: Date | string | number,
  timezone: string,
  options: Intl.DateTimeFormatOptions = {}
): string {
  const dateObj = typeof date === 'string' || typeof date === 'number'
    ? new Date(date)
    : date;

  return new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    ...options,
  }).format(dateObj);
}

/**
 * Check if DST is active in timezone
 */
export function isDSTActive(timezone: string, date: Date = new Date()): boolean {
  const jan = new Date(date.getFullYear(), 0, 1);
  const jul = new Date(date.getFullYear(), 6, 1);

  const janOffset = getTimezoneOffset(timezone, jan);
  const julOffset = getTimezoneOffset(timezone, jul);

  const stdOffset = Math.max(janOffset, julOffset);
  const currentOffset = getTimezoneOffset(timezone, date);

  return currentOffset !== stdOffset;
}

/**
 * Get timezone offset in minutes
 */
function getTimezoneOffset(timezone: string, date: Date): number {
  const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
  const tzDate = new Date(date.toLocaleString('en-US', { timeZone: timezone }));

  return (tzDate.getTime() - utcDate.getTime()) / (1000 * 60);
}

/**
 * React hook for timezone utilities
 */
export function useTimezone() {
  const timezone = useTenantTimezone();

  return {
    timezone,
    normalize: (date: Date | string | number) => normalizeToTenantTimezone(date, timezone),
    format: (date: Date | string | number, options?: Intl.DateTimeFormatOptions) =>
      formatInTenantTimezone(date, timezone, options),
    isDST: (date?: Date) => isDSTActive(timezone, date),
  };
}

