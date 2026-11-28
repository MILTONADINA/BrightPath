import { type CanonicalCountry } from "@/hooks/useCountries";

/** Dial code of `countryCode` (ISO 3166-1 alpha-2) in the list, or "". */
export function dialCodeForCountry(
  countries: readonly CanonicalCountry[],
  countryCode: string | null | undefined,
): string {
  if (!countryCode) return "";
  const wanted = countryCode.trim().toUpperCase();
  return countries.find((country) => country.code === wanted)?.phoneCode ?? "";
}
