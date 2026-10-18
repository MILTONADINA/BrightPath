import { useState, useEffect } from "react";
import * as tenantApi from "@/lib/api/tenant";
import { ALL_AFRICAN_COUNTRIES } from "@/lib/constants/countries";
import { prodConsole } from "@/lib/production-logger";

export interface CanonicalCountry {
  code: string;
  name: string;
  currency: string;
  phoneCode: string;
}

export function useCountries() {
  const [countries, setCountries] = useState<CanonicalCountry[]>([
    ...ALL_AFRICAN_COUNTRIES,
  ]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    async function fetchCountries() {
      try {
        const data = await tenantApi.fetchCountryPresets();

        if (data && data.length > 0) {
          const presetsByCountryCode = new Map(
            data.map((preset) => [preset.country_code.toUpperCase(), preset]),
          );
          const normalizedCountries: CanonicalCountry[] = ALL_AFRICAN_COUNTRIES.map((country) => {
            const preset = presetsByCountryCode.get(country.code);
            return {
              code: country.code,
              name: preset?.country_name || country.name,
              currency: preset?.currency || country.currency,
              // Country presets do not contain dialing prefixes. Keep the
              // canonical catalog value instead of fabricating an empty one.
              phoneCode: country.phoneCode,
            };
          });
          setCountries(normalizedCountries);
        }
      } catch (err) {
        prodConsole.error("Failed to fetch countries", err);
        setError(err instanceof Error ? err : new Error("Unknown error"));
        // Fallback is already set to ALL_AFRICAN_COUNTRIES
      } finally {
        setIsLoading(false);
      }
    }

    void fetchCountries(); // fetchCountries catches its own errors
  }, []);

  return { countries, isLoading, error };
}
