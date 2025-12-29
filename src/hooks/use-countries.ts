import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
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
        const { data, error } = await supabase
          .from("country_presets")
          .select("id, name, currency, phone_prefix")
          .order("name");

        if (error) throw error;

        if (data && data.length > 0) {
          const normalizedCountries: CanonicalCountry[] = data.map((c) => ({
            code: c.id,
            name: c.name || c.country_name,
            // Handle currency if matches expected format, otherwise fallback
            currency: typeof c.currency === "string" ? c.currency : "KES",
            phoneCode: c.phone_prefix || "",
          }));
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

    fetchCountries();
  }, []);

  return { countries, isLoading, error };
}
