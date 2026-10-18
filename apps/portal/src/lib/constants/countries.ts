/**
 * Comprehensive list of all 54 African countries with their currencies and timezones
 */

import { AFRICAN_COUNTRIES_FIRST_HALF } from './countries-first-half';
import { AFRICAN_COUNTRIES_SECOND_HALF } from './countries-second-half';

export const AFRICAN_COUNTRIES = [
  ...AFRICAN_COUNTRIES_FIRST_HALF,
  ...AFRICAN_COUNTRIES_SECOND_HALF,
] as const;

export const AFRICAN_CURRENCIES = Object.values(
  AFRICAN_COUNTRIES.reduce((acc, country) => {
    if (!acc[country.currency]) {
      acc[country.currency] = {
        code: country.currency,
        name: country.currencyName,
        countries: [],
      };
    }
    acc[country.currency].countries.push(country.name);
    return acc;
  }, {} as Record<string, { code: string; name: string; countries: string[] }>)
).sort((a, b) => a.code.localeCompare(b.code));

export const AFRICAN_TIMEZONES = AFRICAN_COUNTRIES.map((country) => ({
  value: country.timezone,
  label: `${country.name} (${country.timezone})`,
  region: country.region,
}))
  .filter(
    (tz, index, self) => index === self.findIndex((t) => t.value === tz.value)
  )
  .sort((a, b) => a.label.localeCompare(b.label));

export const AFRICAN_LANGUAGES = [
  { code: "en", name: "English" },
  { code: "ar", name: "Arabic" },
  { code: "fr", name: "French" },
  { code: "pt", name: "Portuguese" },
  { code: "sw", name: "Swahili" },
  { code: "am", name: "Amharic" },
  { code: "ha", name: "Hausa" },
  { code: "yo", name: "Yoruba" },
  { code: "ig", name: "Igbo" },
  { code: "zu", name: "Zulu" },
  { code: "xh", name: "Xhosa" },
  { code: "af", name: "Afrikaans" },
  { code: "so", name: "Somali" },
  { code: "mg", name: "Malagasy" },
] as const;

// Types for backward compatibility or direct usage
export type AfricanCountryCode = (typeof AFRICAN_COUNTRIES)[number]["code"];

// Main export alias for backward compatibility with code expecting ALL_AFRICAN_COUNTRIES
export const ALL_AFRICAN_COUNTRIES = AFRICAN_COUNTRIES;
