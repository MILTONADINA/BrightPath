import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { CountryPreset } from "@/types/common";

interface CountrySelectionStepProps {
  onNext: (countryId: string) => void;
}

export function CountrySelectionStep({ onNext }: CountrySelectionStepProps) {
  const [countries, setCountries] = useState<CountryPreset[]>([]);
  const [filteredCountries, setFilteredCountries] = useState<CountryPreset[]>([]);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    loadCountries();
  }, []);

  useEffect(() => {
    if (searchTerm) {
      const filtered = countries.filter(country =>
        country.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        country.id.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredCountries(filtered);
    } else {
      setFilteredCountries(countries);
    }
  }, [searchTerm, countries]);

  const loadCountries = async () => {
    try {
      const { data, error } = await supabase
        .from('country_presets')
        .select('id, name, currency')
        .order('name');

      if (error) throw error;
      setCountries((data || []) as CountryPreset[]);
      setFilteredCountries((data || []) as CountryPreset[]);
    } catch (error) {
      toast({
        title: "Error loading countries",
        description: error instanceof Error ? error.message : "Failed to load countries",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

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
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="text-center">
        <h2 className="text-3xl font-bold">Select Your Country</h2>
        <p className="text-muted-foreground mt-2">
          This helps us configure the right currency, education system, and settings for your school.
        </p>
      </div>

      <div className="space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search for your country..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="grid md:grid-cols-2 gap-4 max-h-[500px] overflow-y-auto pr-2">
          {filteredCountries.map((country) => (
            <Card
              key={country.id}
              className={`cursor-pointer transition-all ${
                selectedCountry === country.id
                  ? "ring-2 ring-primary shadow-md"
                  : "hover:shadow-sm"
              }`}
              onClick={() => handleSelectCountry(country.id)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{country.name}</CardTitle>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-mono text-muted-foreground">
                      {country.id}
                    </span>
                    {selectedCountry === country.id && (
                      <div className="h-5 w-5 rounded-full bg-primary flex items-center justify-center">
                        <span className="text-xs text-primary-foreground">✓</span>
                      </div>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <span>Currency:</span>
                  <span className="font-medium">{(country.currency as any)?.code} ({(country.currency as any)?.symbol})</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {filteredCountries.length === 0 && (
          <div className="text-center py-12">
            <p className="text-muted-foreground">No countries found matching "{searchTerm}"</p>
          </div>
        )}
      </div>

      <div className="flex justify-end pt-6">
        <Button onClick={handleContinue} disabled={!selectedCountry} size="lg">
          Continue
        </Button>
      </div>
    </div>
  );
}
