import { useState, useEffect, useCallback } from "react";
import { onActivate } from "@/lib/a11y/activate";
import CircularProgress from "@mui/material/CircularProgress";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { fetchCountries } from "@/lib/api/settings";
import { useToast } from "@/hooks/useToast";
import { CountryPreset } from "@/types/common";
import { Box } from "@mui/material";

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
      const data = await fetchCountries();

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
          education: item.education || {},
          formats: item.formats || {},
          messaging: item.messaging || {},
          created_at: item.created_at || "",
          updated_at: item.updated_at || "",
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
  }, [toast, setLoadError]);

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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: { sm: 24 }, width: { sm: 24 }, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }

  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 }, maxWidth: '4xl', mx: 'auto', px: { sm: 0 } }}>
      <Box sx={{ textAlign: 'center' }}>
        <Box component="h2" sx={{ fontSize: { md: '1.25rem' }, fontWeight: 700 }}>
          Select Your Country
        </Box>
        <Box component="p" sx={{ color: 'text.secondary', mt: 1, fontSize: { md: '0.75rem' } }}>
          This helps us configure the right currency, education system, and
          settings for your school.
        </Box>
      </Box>

      {loadError && (
        <Box
          role="alert"
          sx={{ textAlign: 'center', px: 2, py: 1.5, borderRadius: 1, bgcolor: 'warning.light', color: 'warning.dark', fontSize: { sm: '0.875rem' } }}
        >
          Showing a default list of countries. {loadError}
        </Box>
      )}

      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
        <Box sx={{ position: 'relative' }}>

          <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: { sm: 12 }, width: { sm: 12 }, color: 'text.secondary' }} />
          <Input
            placeholder="Search for your country..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            sx={{ pl: 5, minHeight: { sm: '44px' }, fontSize: { sm: '0.875rem' } }}
          />
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: { sm: 1.5 }, maxHeight: '500px', overflowY: 'auto', pr: 1 }}>
          {filteredCountries.map((country) => (
            <Card
              key={country.id}
              sx={{
                cursor: 'pointer',
                transition: 'box-shadow 0.2s',
                outline: selectedCountry === country.id ? '2px solid' : 'none',
                outlineColor: 'primary.main',
                boxShadow: selectedCountry === country.id ? 3 : 0,
                '&:hover': { boxShadow: 1 },
              }}
              onClick={() => handleSelectCountry(country.id)} role="button" tabIndex={0} onKeyDown={onActivate(() => { handleSelectCountry(country.id) })}>
              <CardHeader sx={{ pb: { sm: 1 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                  <CardTitle sx={{ fontSize: { md: '0.875rem' } }}>
                    {country.name}
                  </CardTitle>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 0.75 } }}>
                    <Box component="span" sx={{ fontSize: { sm: '0.75rem' }, fontFamily: 'monospace', color: 'text.secondary' }}>
                      {country.id}
                    </Box>
                    {selectedCountry === country.id && (
                      <Box sx={{ height: { sm: 16 }, width: { sm: 16 }, borderRadius: '50%', bgcolor: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Box component="span" sx={{ fontSize: '0.75rem', color: 'primary.contrastText' }}>
                          ✓
                        </Box>
                      </Box>
                    )}
                  </Box>
                </Box>
              </CardHeader>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 0.75 }, fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>
                  <span>Currency:</span>
                  <Box component="span" sx={{ fontWeight: 500 }}>
                    {country.currency?.code || "N/A"} (
                    {country.currency?.symbol || ""})
                  </Box>
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>

        {filteredCountries.length === 0 && (
          <Box sx={{ textAlign: 'center', py: { md: 4 } }}>
            <Box component="p" sx={{ color: 'text.secondary', fontSize: { sm: '0.875rem' } }}>
              No countries found matching "{searchTerm}"
            </Box>
          </Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', pt: { md: 2 } }}>
        <Button
          onClick={handleContinue}
          disabled={!selectedCountry}
          size="lg"
          sx={{ width: { sm: 'auto' }, minHeight: '52px' }}
        >
          Continue
        </Button>
      </Box>
    </Box>
  );
}
