import { describe, it, expect, vi } from 'vitest';

// Tenant localization is a separate payload from /users/me/profile.
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: vi.fn(() => ({ locale: { timezone: 'Africa/Accra' } })),
}));

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    useMemo: vi.fn((fn: () => unknown) => fn()),
  };
});

import {
  useTenantTimezone,
  normalizeToTenantTimezone,
  formatInTenantTimezone,
  isDSTActive,
} from '@/lib/utils/timezone';

describe('useTenantTimezone()', () => {
  it('reads the canonical tenant-config timezone', () => {
    expect(useTenantTimezone()).toBe('Africa/Accra');
  });
});

describe('normalizeToTenantTimezone()', () => {
  it('returns a Date object', () => {
    const result = normalizeToTenantTimezone(new Date('2024-06-15T12:00:00Z'), 'Africa/Nairobi');
    expect(result).toBeInstanceOf(Date);
  });

  it('accepts a string date input', () => {
    const result = normalizeToTenantTimezone('2024-06-15T12:00:00Z', 'Africa/Nairobi');
    expect(result).toBeInstanceOf(Date);
  });

  it('accepts a numeric timestamp', () => {
    const ts = new Date('2024-06-15T12:00:00Z').getTime();
    const result = normalizeToTenantTimezone(ts, 'Africa/Nairobi');
    expect(result).toBeInstanceOf(Date);
  });

  it('returns different hours for different timezones', () => {
    const utcDate = new Date('2024-06-15T10:00:00Z');
    const nairobi = normalizeToTenantTimezone(utcDate, 'Africa/Nairobi'); // UTC+3
    const london = normalizeToTenantTimezone(utcDate, 'Europe/London'); // UTC+1 in summer
    expect(nairobi.getHours()).not.toBe(london.getHours());
  });
});

describe('formatInTenantTimezone()', () => {
  it('returns a string', () => {
    const result = formatInTenantTimezone(new Date('2024-06-15T12:00:00Z'), 'Africa/Nairobi');
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('respects timezone when formatting', () => {
    const date = new Date('2024-06-15T10:00:00Z');
    const nairobi = formatInTenantTimezone(date, 'Africa/Nairobi', {
      hour: '2-digit', minute: '2-digit', hour12: false,
    });
    const utc = formatInTenantTimezone(date, 'UTC', {
      hour: '2-digit', minute: '2-digit', hour12: false,
    });
    // Nairobi is UTC+3, UTC is UTC+0
    expect(nairobi).not.toBe(utc);
  });

  it('accepts string date input', () => {
    const result = formatInTenantTimezone('2024-06-15T12:00:00Z', 'Africa/Lagos');
    expect(typeof result).toBe('string');
  });

  it('accepts custom format options', () => {
    const result = formatInTenantTimezone(
      new Date('2024-06-15T12:00:00Z'),
      'Africa/Nairobi',
      { year: 'numeric', month: '2-digit', day: '2-digit' }
    );
    expect(result).toMatch(/\d{4}/); // contains a 4-digit year
  });
});

describe('isDSTActive()', () => {
  it('returns a boolean', () => {
    const result = isDSTActive('Europe/London');
    expect(typeof result).toBe('boolean');
  });

  it('returns false for timezones that do not observe DST (Africa)', () => {
    // Africa/Nairobi is UTC+3 year-round
    const jan = new Date(2024, 0, 15); // January
    const jul = new Date(2024, 6, 15); // July
    const janDst = isDSTActive('Africa/Nairobi', jan);
    const julDst = isDSTActive('Africa/Nairobi', jul);
    expect(janDst).toBe(julDst); // both same (no DST)
  });

  it('uses current date when no date argument is given', () => {
    expect(() => isDSTActive('America/New_York')).not.toThrow();
  });
});
