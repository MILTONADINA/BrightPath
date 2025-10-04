/**
 * Timezone utilities for multi-tenant date/time handling
 * Prevents timezone-related bugs in attendance, invoicing, and scheduling
 */

import { format, parseISO, formatISO } from 'date-fns';
import { toZonedTime, fromZonedTime } from 'date-fns-tz';
import { getConfig } from './config';

/**
 * Get tenant timezone from config or profile
 * Falls back to system timezone if not configured
 */
export function getTenantTimezone(tenantTimezone?: string): string {
  return tenantTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * Convert UTC date to tenant's local timezone
 */
export function toTenantTime(utcDate: Date | string, tenantTimezone?: string): Date {
  const date = typeof utcDate === 'string' ? parseISO(utcDate) : utcDate;
  const timezone = getTenantTimezone(tenantTimezone);
  return toZonedTime(date, timezone);
}

/**
 * Convert tenant's local time to UTC for storage
 */
export function toUTC(localDate: Date | string, tenantTimezone?: string): Date {
  const date = typeof localDate === 'string' ? parseISO(localDate) : localDate;
  const timezone = getTenantTimezone(tenantTimezone);
  return fromZonedTime(date, timezone);
}

/**
 * Format date in tenant's timezone
 */
export function formatInTenantTime(
  utcDate: Date | string,
  formatString: string = 'PPpp',
  tenantTimezone?: string
): string {
  const localDate = toTenantTime(utcDate, tenantTimezone);
  return format(localDate, formatString);
}

/**
 * Get current date in tenant's timezone (for date-only operations)
 */
export function getTenantToday(tenantTimezone?: string): Date {
  const now = new Date();
  return toTenantTime(now, tenantTimezone);
}

/**
 * Get current date as YYYY-MM-DD string in tenant's timezone
 */
export function getTenantTodayString(tenantTimezone?: string): string {
  const today = getTenantToday(tenantTimezone);
  return format(today, 'yyyy-MM-dd');
}

/**
 * Parse date string in tenant's timezone and convert to UTC
 */
export function parseTenantDate(dateString: string, tenantTimezone?: string): Date {
  // Parse as local date in tenant's timezone
  const localDate = new Date(dateString + 'T00:00:00');
  return toUTC(localDate, tenantTimezone);
}

/**
 * Check if a date is in the past (tenant timezone aware)
 */
export function isInPast(date: Date | string, tenantTimezone?: string): boolean {
  const checkDate = toTenantTime(date, tenantTimezone);
  const now = getTenantToday(tenantTimezone);
  return checkDate < now;
}

/**
 * Check if a date is in the future (tenant timezone aware)
 */
export function isInFuture(date: Date | string, tenantTimezone?: string): boolean {
  const checkDate = toTenantTime(date, tenantTimezone);
  const now = getTenantToday(tenantTimezone);
  return checkDate > now;
}

/**
 * Safe date creation for database operations
 * Always returns ISO string in UTC
 */
export function createDatabaseDate(localDate?: Date | string, tenantTimezone?: string): string {
  const date = localDate ? (typeof localDate === 'string' ? parseISO(localDate) : localDate) : new Date();
  const utcDate = localDate ? toUTC(date, tenantTimezone) : date;
  return formatISO(utcDate);
}

/**
 * Get start and end of day in UTC for a given date in tenant timezone
 * Useful for date range queries
 */
export function getDayBoundsUTC(date: Date | string, tenantTimezone?: string): {
  start: Date;
  end: Date;
} {
  const localDate = toTenantTime(date, tenantTimezone);
  
  // Set to start of day in local timezone
  const startOfDay = new Date(localDate);
  startOfDay.setHours(0, 0, 0, 0);
  
  // Set to end of day in local timezone
  const endOfDay = new Date(localDate);
  endOfDay.setHours(23, 59, 59, 999);
  
  return {
    start: toUTC(startOfDay, tenantTimezone),
    end: toUTC(endOfDay, tenantTimezone)
  };
}
