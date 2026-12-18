import { describe, it, expect } from 'vitest';
import {
  AFRICAN_COUNTRY_MAPPINGS,
  getCountryPreset,
  getCurrencyForCountry,
  getTimezoneForCountry,
  getAllCountryCodes,
  isValidCountryCode,
} from '@/lib/constants/countryMappings';
import type { CountryMapping } from '@/lib/constants/countryMappings';

describe('AFRICAN_COUNTRY_MAPPINGS', () => {
  it('contains at least 54 country entries', () => {
    expect(Object.keys(AFRICAN_COUNTRY_MAPPINGS).length).toBeGreaterThanOrEqual(54);
  });

  it('every entry has code, name, currency, and timezone', () => {
    expect(Object.entries(AFRICAN_COUNTRY_MAPPINGS).length).toBeGreaterThan(0);
    for (const [key, mapping] of Object.entries(AFRICAN_COUNTRY_MAPPINGS)) {
      expect(mapping.code).toBeTruthy();
      expect(mapping.name).toBeTruthy();
      expect(mapping.currency).toBeTruthy();
      expect(mapping.timezone).toBeTruthy();
      // Key matches the code field
      expect(mapping.code).toBe(key);
    }
  });

  it('all country codes are 2-letter uppercase', () => {
    expect(Object.keys(AFRICAN_COUNTRY_MAPPINGS).length).toBeGreaterThan(0);
    for (const key of Object.keys(AFRICAN_COUNTRY_MAPPINGS)) {
      expect(key).toMatch(/^[A-Z]{2}$/);
    }
  });

  it('all timezones are IANA format (contain a slash)', () => {
    expect(Object.entries(AFRICAN_COUNTRY_MAPPINGS).length).toBeGreaterThan(0);
    for (const [, mapping] of Object.entries(AFRICAN_COUNTRY_MAPPINGS)) {
      expect(mapping.timezone).toContain('/');
    }
  });

  it('all currency codes are 3-letter uppercase', () => {
    expect(Object.entries(AFRICAN_COUNTRY_MAPPINGS).length).toBeGreaterThan(0);
    for (const [, mapping] of Object.entries(AFRICAN_COUNTRY_MAPPINGS)) {
      expect(mapping.currency).toMatch(/^[A-Z]{3}$/);
    }
  });

  // Spot checks for key markets
  it('KE maps to KES and Africa/Nairobi', () => {
    expect(AFRICAN_COUNTRY_MAPPINGS.KE.currency).toBe('KES');
    expect(AFRICAN_COUNTRY_MAPPINGS.KE.timezone).toBe('Africa/Nairobi');
    expect(AFRICAN_COUNTRY_MAPPINGS.KE.name).toBe('Kenya');
  });

  it('NG maps to NGN and Africa/Lagos', () => {
    expect(AFRICAN_COUNTRY_MAPPINGS.NG.currency).toBe('NGN');
    expect(AFRICAN_COUNTRY_MAPPINGS.NG.timezone).toBe('Africa/Lagos');
  });

  it('ZA maps to ZAR and Africa/Johannesburg', () => {
    expect(AFRICAN_COUNTRY_MAPPINGS.ZA.currency).toBe('ZAR');
    expect(AFRICAN_COUNTRY_MAPPINGS.ZA.timezone).toBe('Africa/Johannesburg');
  });

  it('ET maps to ETB', () => {
    expect(AFRICAN_COUNTRY_MAPPINGS.ET.currency).toBe('ETB');
  });

  it('EG maps to EGP', () => {
    expect(AFRICAN_COUNTRY_MAPPINGS.EG.currency).toBe('EGP');
  });
});

describe('getCountryPreset', () => {
  it('returns the mapping for a valid country code', () => {
    const preset = getCountryPreset('KE');
    expect(preset).not.toBeNull();
    expect(preset!.name).toBe('Kenya');
    expect(preset!.currency).toBe('KES');
    expect(preset!.timezone).toBe('Africa/Nairobi');
  });

  it('returns null for an invalid country code', () => {
    expect(getCountryPreset('XX')).toBeNull();
  });

  it('returns null for an empty string', () => {
    expect(getCountryPreset('')).toBeNull();
  });

  it('returns null for a lowercase code (codes are uppercase)', () => {
    expect(getCountryPreset('ke')).toBeNull();
  });

  it('returns correct CountryMapping shape', () => {
    const preset = getCountryPreset('GH') as CountryMapping;
    expect(preset).toHaveProperty('code');
    expect(preset).toHaveProperty('name');
    expect(preset).toHaveProperty('currency');
    expect(preset).toHaveProperty('timezone');
  });
});

describe('getCurrencyForCountry', () => {
  it('returns KES for Kenya (KE)', () => {
    expect(getCurrencyForCountry('KE')).toBe('KES');
  });

  it('returns NGN for Nigeria (NG)', () => {
    expect(getCurrencyForCountry('NG')).toBe('NGN');
  });

  it('returns ZAR for South Africa (ZA)', () => {
    expect(getCurrencyForCountry('ZA')).toBe('ZAR');
  });

  it('falls back to USD for unknown country code', () => {
    expect(getCurrencyForCountry('XX')).toBe('USD');
  });

  it('falls back to USD for empty string', () => {
    expect(getCurrencyForCountry('')).toBe('USD');
  });
});

describe('getTimezoneForCountry', () => {
  it('returns Africa/Nairobi for Kenya (KE)', () => {
    expect(getTimezoneForCountry('KE')).toBe('Africa/Nairobi');
  });

  it('returns Africa/Lagos for Nigeria (NG)', () => {
    expect(getTimezoneForCountry('NG')).toBe('Africa/Lagos');
  });

  it('falls back to Africa/Nairobi for unknown code', () => {
    expect(getTimezoneForCountry('ZZ')).toBe('Africa/Nairobi');
  });

  it('falls back to Africa/Nairobi for empty string', () => {
    expect(getTimezoneForCountry('')).toBe('Africa/Nairobi');
  });
});

describe('getAllCountryCodes', () => {
  it('returns an array of strings', () => {
    const codes = getAllCountryCodes();
    expect(Array.isArray(codes)).toBe(true);
    expect(codes.length).toBeGreaterThanOrEqual(54);
  });

  it('contains KE, NG, ZA, ET, EG', () => {
    const codes = getAllCountryCodes();
    expect(codes).toContain('KE');
    expect(codes).toContain('NG');
    expect(codes).toContain('ZA');
    expect(codes).toContain('ET');
    expect(codes).toContain('EG');
  });

  it('all codes are 2-letter uppercase', () => {
    expect(getAllCountryCodes().length).toBeGreaterThan(0);
    for (const code of getAllCountryCodes()) {
      expect(code).toMatch(/^[A-Z]{2}$/);
    }
  });

  it('has no duplicate codes', () => {
    const codes = getAllCountryCodes();
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe('isValidCountryCode', () => {
  it('returns true for KE', () => {
    expect(isValidCountryCode('KE')).toBe(true);
  });

  it('returns true for all codes in getAllCountryCodes()', () => {
    expect(getAllCountryCodes().length).toBeGreaterThan(0);
    for (const code of getAllCountryCodes()) {
      expect(isValidCountryCode(code)).toBe(true);
    }
  });

  it('returns false for an unknown code', () => {
    expect(isValidCountryCode('XY')).toBe(false);
  });

  it('returns false for an empty string', () => {
    expect(isValidCountryCode('')).toBe(false);
  });

  it('returns false for a lowercase valid code', () => {
    expect(isValidCountryCode('ke')).toBe(false);
  });
});
