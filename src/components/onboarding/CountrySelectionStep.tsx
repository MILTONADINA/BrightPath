import { useState, useEffect, useCallback } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { CountryPreset } from "@/types/common";

// Fallback countries in case database query fails
const FALLBACK_COUNTRIES: CountryPreset[] = [
  {
    id: "KE",
    name: "Kenya",
    currency: { code: "KES", symbol: "KSh", name: "Kenya Shilling" },
    education: {},
    formats: {},
    messaging: {},
    created_at: "",
    updated_at: "",
  },
  {
    id: "TZ",
    name: "Tanzania",
    currency: { code: "TZS", symbol: "TSh", name: "Tanzania Shilling" },
    education: {},
    formats: {},
    messaging: {},
    created_at: "",
    updated_at: "",
  },
  {
    id: "UG",
    name: "Uganda",
    currency: { code: "UGX", symbol: "USh", name: "Uganda Shilling" },
    education: {},
    formats: {},
    messaging: {},
    created_at: "",
    updated_at: "",
  },
  {
    id: "RW",
    name: "Rwanda",
    currency: { code: "RWF", symbol: "FRw", name: "Rwanda Franc" },
    education: {},
    formats: {},
    messaging: {},
    created_at: "",
    updated_at: "",
  },
  {
    id: "NG",
    name: "Nigeria",
    currency: { code: "NGN", symbol: "₦", name: "Nigerian Naira" },
    education: {},
    formats: {},
    messaging: {},
    created_at: "",
    updated_at: "",
  },
  {
    id: "GH",
    name: "Ghana",
    currency: { code: "GHS", symbol: "₵", name: "Ghana Cedi" },
    education: {},
    formats: {},
    messaging: {},
    created_at: "",
    updated_at: "",
  },
  {
    id: "ZA",
    name: "South Africa",
    currency: { code: "ZAR", symbol: "R", name: "South African Rand" },
    education: {},
    formats: {},
    messaging: {},
    created_at: "",
    updated_at: "",
  },
];

interface CountrySelectionStepProps {
  onNext: (countryId: string) => void;
}

export function CountrySelectionStep({ onNext }: CountrySelectionStepProps) {
  const [countries, setCountries] = useState<CountryPreset[]>([]);
  const [filteredCountries, setFilteredCountries] = useState<CountryPreset[]>(
    []
  );
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { toast } = useToast();

  const loadCountries = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from("country_presets")
        .select("id, name, currency")
        .order("name");

      if (error) throw error;

      // Properly transform JSONB currency data to match CountryPreset type
      const transformedCountries: CountryPreset[] = (data || []).map((item) => {
        const currencyData =
          typeof item.currency === "string"
            ? JSON.parse(item.currency)
            : item.currency;

        return {
          id: item.id,
          name: item.name || "Unknown Country",
          currency: {
            code: currencyData?.code || "",
            symbol: currencyData?.symbol || "",
            name: currencyData?.name || currencyData?.code || "",
          },
          education: {},
          formats: {},
          messaging: {},
          created_at: "",
          updated_at: "",
        };
      });

      // Use fallback if no countries returned
      if (transformedCountries.length === 0) {
        setCountries(FALLBACK_COUNTRIES);
        setFilteredCountries(FALLBACK_COUNTRIES);
      } else {
        setCountries(transformedCountries);
        setFilteredCountries(transformedCountries);
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to load countries";
      setLoadError(errorMessage);
      // Use fallback countries to allow user to continue
      setCountries(FALLBACK_COUNTRIES);
      setFilteredCountries(FALLBACK_COUNTRIES);
      toast({
        title: "Using default countries",
        description: "Could not load all countries. Showing common options.",
        variant: "default",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadCountries();
  }, [loadCountries]);

  useEffect(() => {
    if (searchTerm) {
      const filtered = countries.filter(
        (country) =>
          country.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (country.currency?.code || "")
            .toLowerCase()
            .includes(searchTerm.toLowerCase())
      );
      setFilteredCountries(filtered);
    } else {
      setFilteredCountries(countries);
    }
  }, [searchTerm, countries]);

  const handleSelectCountry = (countryId: string) => {
    setSelectedCountry(countryId);
  };

  const handleContinue = () => {
    if (!selectedCountry) {
      toast({
        title: "Please select a country",
        description: "You must choose your school's country to continue",
        variant: "destructive",
      });
      return;
    }
    onNext(selectedCountry);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 sm:h-6 sm:w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-5 md:space-y-4 max-w-4xl mx-auto px-4 sm:px-0">
      <div className="text-center">
        <h2 className="text-3xl sm:text-2xl md:text-xl font-bold">
          Select Your Country
        </h2>
        <p className="text-muted-foreground mt-2 text-base sm:text-sm md:text-xs">
          This helps us configure the right currency, education system, and
          settings for your school.
        </p>
      </div>

      <div className="space-y-4 sm:space-y-3">
        <div className="relative">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-3 sm:w-3 text-muted-foreground" />
          <Input
            placeholder="Search for your country..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 min-h-[48px] sm:min-h-[44px] text-base sm:text-sm"
          />
        </div>

        <div className="grid md:grid-cols-2 gap-4 sm:gap-3 max-h-[500px] overflow-y-auto pr-2">
          {filteredCountries.map((country) => (
            <Card
              key={country.id}
              className={`cursor-pointer transition-all touch-manipulation ${
                selectedCountry === country.id
                  ? "ring-2 ring-primary shadow-md"
                  : "hover:shadow-sm active:scale-98"
              }`}
              onClick={() => handleSelectCountry(country.id)}
            >
              <CardHeader className="pb-3 sm:pb-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-lg sm:text-base md:text-sm">
                    {country.name}
                  </CardTitle>
                  <div className="flex items-center gap-2 sm:gap-1.5">
                    <span className="text-sm sm:text-xs font-mono text-muted-foreground">
                      {country.id}
                    </span>
                    {selectedCountry === country.id && (
                      <div className="h-5 w-5 sm:h-4 sm:w-4 rounded-full bg-primary flex items-center justify-center shrink-0">
                        <span className="text-xs sm:text-[10px] text-primary-foreground">
                          ✓
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 sm:gap-1.5 text-sm sm:text-xs text-muted-foreground">
                  <span>Currency:</span>
                  <span className="font-medium">
                    {country.currency?.code || "N/A"} (
                    {country.currency?.symbol || ""})
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {filteredCountries.length === 0 && (
          <div className="text-center py-12 sm:py-10 md:py-8">
            <p className="text-muted-foreground text-base sm:text-sm">
              No countries found matching "{searchTerm}"
            </p>
          </div>
        )}
      </div>

      <div className="flex justify-end pt-6 sm:pt-5 md:pt-4">
        <Button
          onClick={handleContinue}
          disabled={!selectedCountry}
          size="lg"
          className="w-full sm:w-auto min-h-[52px] sm:min-h-[44px] touch-manipulation"
        >
          Continue
        </Button>
      </div>
    </div>
  );
}
