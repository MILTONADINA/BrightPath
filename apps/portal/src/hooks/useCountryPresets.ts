/**
 * useCountryPresets - Hook for fetching country presets
 * Used by platform admin to manage country configuration presets
 */
import { useQuery } from "@tanstack/react-query";
import { fetchCountryPresets, CountryPresetInfo } from "@/lib/api/tenant";

/**
 * Fetch all country presets
 */
export function useCountryPresets() {
  return useQuery<CountryPresetInfo[], Error>({
    queryKey: ["country-presets"],
    queryFn: fetchCountryPresets,
  });
}

export type { CountryPresetInfo };
