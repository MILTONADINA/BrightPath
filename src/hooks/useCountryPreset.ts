import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Json } from "@/integrations/supabase/types";

interface CountryPreset {
  id: string;
  name: string;
  currency: string;
  education: EducationConfig;
  formats: FormatsConfig;
  messaging: Json;
  id: string; // This stores the country code (e.g. "KE")
  name: string;
  currency: string;
  education: EducationConfig;
  formats: FormatsConfig;
  messaging: Json;
  country_code?: string; // Optional since it may not be in DB
}

interface FormatsConfig {
  phone?: { mask: string };
  date?: string;
}

interface EducationConfig {
  gradeScales?: unknown[];
  levels?: unknown[];
  examBoards?: unknown[];
}

interface TenantWithCountryPreset {
  country_preset_id: string | null;
}

export function useCountryPreset(tenantId?: string) {
  const [preset, setPreset] = useState<CountryPreset | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  const loadCountryPreset = useCallback(async () => {
    try {
      if (!tenantId) {
        setIsLoading(false);
        return;
      }

      // Get tenant's country preset
      const { data: tenant, error: tenantError } = await supabase
        .from("tenants")
        .select("country_preset_id")
        .eq("id", tenantId)
        .maybeSingle();

      if (tenantError) throw tenantError;

      const typedTenant = tenant as TenantWithCountryPreset | null;
      if (!typedTenant?.country_preset_id) {
        setIsLoading(false);
        return;
      }

      // Get country preset details
      const { data: presetData, error: presetError } = await supabase
        .from("country_presets")
        .select(
          `
          id,
          name,
          currency,
          education,
          formats,
          messaging,
          created_at
        `
        )
        .eq("id", typedTenant.country_preset_id)
        .maybeSingle();

      if (presetError) throw presetError;
      if (!presetData) {
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.warn("Country preset not found for tenant");
        });
        return;
      }

      // Cast the response to match our interface, assuming DB returns fields matching structure
      // Note: Supabase types might verify this, but for now we trust the runtime data + our fixes below
      setPreset(presetData as unknown as CountryPreset);
    } catch (error: unknown) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.error("Error loading country preset:", error);
      });
      const message = error instanceof Error ? error.message : "Unknown error";
      toast({
        title: "Error loading country settings",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [tenantId, toast]);

  useEffect(() => {
    loadCountryPreset();
  }, [loadCountryPreset]);

  const formatCurrency = (amount: number): string => {
    if (!preset?.currency) return amount.toString();

    // Lookup currency details from our canonical list if possible
    // The DB stores the currency code (e.g. "KES")
    const currencyCode = preset.currency;

    // Default to strict formatting if we can't find symbol
    // But usually countries list has it.
    // If not found, just use code.
    // Wait, countryData.currency IS the code.
    // The previous code assumed an object { symbol, position, code }.
    // Our static list doesn't strictly have "symbol" (e.g. Ksh), it just has code "KES".
    // Most Intl.NumberFormat can handle this.

    try {
      return new Intl.NumberFormat("en-" + (preset.country_code || (preset.id?.length === 2 ? preset.id : "US")), {
        style: "currency",
        currency: currencyCode,
      }).format(amount);
    } catch (e) {
      return `${currencyCode} ${amount.toLocaleString()}`;
    }
  };

  const formatPhone = (phone: string): string => {
    if (!preset?.formats?.phone?.mask) return phone;
    // Simple masking - could be enhanced
    return phone;
  };

  const formatDate = (date: Date | string): string => {
    if (!preset?.formats?.date) return new Date(date).toLocaleDateString();

    const d = new Date(date);
    const format = preset.formats.date;

    // Simple format conversion
    if (format === "DD/MM/YYYY") {
      return d.toLocaleDateString("en-GB");
    } else if (format === "MM/DD/YYYY") {
      return d.toLocaleDateString("en-US");
    }

    return d.toLocaleDateString();
  };

  const getGradeScales = () => {
    return preset?.education?.gradeScales || [];
  };

  const getEducationLevels = () => {
    return preset?.education?.levels || [];
  };

  const getExamBoards = () => {
    return preset?.education?.examBoards || [];
  };

  return {
    preset,
    isLoading,
    formatCurrency,
    formatPhone,
    formatDate,
    getGradeScales,
    getEducationLevels,
    getExamBoards,
    reload: loadCountryPreset,
  };
}
