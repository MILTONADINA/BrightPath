import { describe, it, expect } from 'vitest';
import {
  AFRICAN_COUNTRIES,
  ALL_AFRICAN_COUNTRIES,
  AFRICAN_CURRENCIES,
  AFRICAN_TIMEZONES,
  AFRICAN_LANGUAGES,
} from '@/lib/constants/countries';
import type { AfricanCountryCode } from '@/lib/constants/countries';

describe('AFRICAN_COUNTRIES', () => {
  it('contains at least 54 entries', () => {
    // 54 sovereign + Western Sahara
    expect(AFRICAN_COUNTRIES.length).toBeGreaterThanOrEqual(54);
  });

  it('every entry has required fields', () => {
    expect(AFRICAN_COUNTRIES.length).toBeGreaterThan(0);
    for (const country of AFRICAN_COUNTRIES) {
      expect(country.code).toBeTruthy();
      expect(country.name).toBeTruthy();
      expect(country.currency).toBeTruthy();
      expect(country.currencyName).toBeTruthy();
      expect(country.timezone).toBeTruthy();
      expect(country.region).toBeTruthy();
      expect(country.phoneCode).toBeTruthy();
    }
  });

  it('all country codes are 2-letter uppercase ISO', () => {
    expect(AFRICAN_COUNTRIES.length).toBeGreaterThan(0);
    for (const country of AFRICAN_COUNTRIES) {
      expect(country.code).toMatch(/^[A-Z]{2}$/);
    }
  });

  it('all country codes are unique', () => {
    const codes = AFRICAN_COUNTRIES.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('all phone codes start with +', () => {
    expect(AFRICAN_COUNTRIES.length).toBeGreaterThan(0);
    for (const country of AFRICAN_COUNTRIES) {
      expect(country.phoneCode).toMatch(/^\+\d+$/);
    }
  });

  it('all timezones contain a slash (IANA format)', () => {
    expect(AFRICAN_COUNTRIES.length).toBeGreaterThan(0);
    for (const country of AFRICAN_COUNTRIES) {
      expect(country.timezone).toContain('/');
    }
  });

  it('regions are limited to valid African regions', () => {
    const validRegions = new Set([
      'North Africa', 'West Africa', 'Central Africa', 'East Africa', 'Southern Africa',
    ]);
    expect(AFRICAN_COUNTRIES.length).toBeGreaterThan(0);
    for (const country of AFRICAN_COUNTRIES) {
      expect(validRegions.has(country.region)).toBe(true);
    }
  });

  // Key country spot checks
  it('includes Kenya with correct currency and timezone', () => {
    const kenya = AFRICAN_COUNTRIES.find((c) => c.code === 'KE');
    expect(kenya).toBeDefined();
    expect(kenya!.currency).toBe('KES');
    expect(kenya!.timezone).toBe('Africa/Nairobi');
    expect(kenya!.phoneCode).toBe('+254');
    expect(kenya!.region).toBe('East Africa');
  });

  it('includes Nigeria', () => {
    const ng = AFRICAN_COUNTRIES.find((c) => c.code === 'NG');
    expect(ng).toBeDefined();
    expect(ng!.currency).toBe('NGN');
  });

  it('includes South Africa', () => {
    const za = AFRICAN_COUNTRIES.find((c) => c.code === 'ZA');
    expect(za).toBeDefined();
    expect(za!.currency).toBe('ZAR');
    expect(za!.region).toBe('Southern Africa');
  });

  it('includes Ethiopia', () => {
    const et = AFRICAN_COUNTRIES.find((c) => c.code === 'ET');
    expect(et).toBeDefined();
    expect(et!.currency).toBe('ETB');
  });
});

describe('ALL_AFRICAN_COUNTRIES (alias)', () => {
  it('is the same reference as AFRICAN_COUNTRIES', () => {
    expect(ALL_AFRICAN_COUNTRIES).toBe(AFRICAN_COUNTRIES);
  });
});

describe('AFRICAN_CURRENCIES', () => {
  it('is a non-empty array', () => {
    expect(AFRICAN_CURRENCIES.length).toBeGreaterThan(0);
  });

  it('every entry has code, name, and countries array', () => {
    expect(AFRICAN_CURRENCIES.length).toBeGreaterThan(0);
    for (const currency of AFRICAN_CURRENCIES) {
      expect(currency.code).toBeTruthy();
      expect(currency.name).toBeTruthy();
      expect(Array.isArray(currency.countries)).toBe(true);
      expect(currency.countries.length).toBeGreaterThan(0);
    }
  });

  it('all currency codes are unique', () => {
    const codes = AFRICAN_CURRENCIES.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('includes KES (Kenyan Shilling)', () => {
    const kes = AFRICAN_CURRENCIES.find((c) => c.code === 'KES');
    expect(kes).toBeDefined();
    expect(kes!.countries).toContain('Kenya');
  });

  it('is sorted alphabetically by code', () => {
    expect(AFRICAN_CURRENCIES.length).toBeGreaterThan(1);
    for (let i = 0; i < AFRICAN_CURRENCIES.length - 1; i++) {
      expect(
        AFRICAN_CURRENCIES[i].code.localeCompare(AFRICAN_CURRENCIES[i + 1].code)
      ).toBeLessThanOrEqual(0);
    }
  });
});

describe('AFRICAN_TIMEZONES', () => {
  it('is a non-empty array', () => {
    expect(AFRICAN_TIMEZONES.length).toBeGreaterThan(0);
  });

  it('every entry has value, label, and region', () => {
    expect(AFRICAN_TIMEZONES.length).toBeGreaterThan(0);
    for (const tz of AFRICAN_TIMEZONES) {
      expect(tz.value).toBeTruthy();
      expect(tz.label).toBeTruthy();
      expect(tz.region).toBeTruthy();
    }
  });

  it('all timezone values are unique (deduplicated)', () => {
    const values = AFRICAN_TIMEZONES.map((t) => t.value);
    expect(new Set(values).size).toBe(values.length);
  });

  it('includes Africa/Nairobi', () => {
    const nairobi = AFRICAN_TIMEZONES.find((t) => t.value === 'Africa/Nairobi');
    expect(nairobi).toBeDefined();
  });

  it('all timezone values contain a slash (IANA format)', () => {
    expect(AFRICAN_TIMEZONES.length).toBeGreaterThan(0);
    for (const tz of AFRICAN_TIMEZONES) {
      expect(tz.value).toContain('/');
    }
  });

  it('labels include the timezone value in parentheses', () => {
    expect(AFRICAN_TIMEZONES.length).toBeGreaterThan(0);
    for (const tz of AFRICAN_TIMEZONES) {
      expect(tz.label).toContain(tz.value);
    }
  });
});

describe('AFRICAN_LANGUAGES', () => {
  it('is a non-empty array', () => {
    expect(AFRICAN_LANGUAGES.length).toBeGreaterThan(0);
  });

  it('contains at least the 7 required BrightPath languages', () => {
    const codes = AFRICAN_LANGUAGES.map((l) => l.code);
    // English, French, Swahili, Arabic, Hausa, Yoruba, Amharic
    expect(codes).toContain('en');
    expect(codes).toContain('fr');
    expect(codes).toContain('sw');
    expect(codes).toContain('ar');
    expect(codes).toContain('ha');
    expect(codes).toContain('yo');
    expect(codes).toContain('am');
  });

  it('every language has a code and a name', () => {
    expect(AFRICAN_LANGUAGES.length).toBeGreaterThan(0);
    for (const lang of AFRICAN_LANGUAGES) {
      expect(lang.code.trim().length).toBeGreaterThan(0);
      expect(lang.name.trim().length).toBeGreaterThan(0);
    }
  });

  it('all language codes are unique', () => {
    const codes = AFRICAN_LANGUAGES.map((l) => l.code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe('AfricanCountryCode type', () => {
  it('KE is a valid country code', () => {
    const code: AfricanCountryCode = 'KE';
    expect(AFRICAN_COUNTRIES.map((c) => c.code)).toContain(code);
  });
});
