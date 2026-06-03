import { useEffect, useState, useCallback } from "react";
import * as tenantApi from "@/lib/api/tenant";
import { useToast } from "@/hooks/useToast";

// Re-export types from API
export type { DetailedCountryPreset } from "@/lib/api/tenant";

export function useCountryPreset(tenantId?: string) {
  const [preset, setPreset] = useState<tenantApi.DetailedCountryPreset | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  const loadCountryPreset = useCallback(async () => {
    try {
      if (!tenantId) {
        setIsLoading(false);
        return;
      }

      // Get tenant's country preset
      const countryPresetId = await tenantApi.getTenantCountryPresetId(tenantId);

      if (!countryPresetId) {
        setIsLoading(false);
        return;
      }

      // Get country preset details
      const presetData = await tenantApi.fetchDetailedCountryPreset(countryPresetId);

      if (!presetData) {
        import("@/lib/production-logger").then(({ prodConsole }) => {
          prodConsole.warn("Country preset not found for tenant");
        });
        return;
      }

      setPreset(presetData);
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

    const currencyCode = preset.currency;

    try {
      return new Intl.NumberFormat("en-" + (preset.country_code || (preset.id?.length === 2 ? preset.id : "US")), {
        style: "currency",
        currency: currencyCode,
      }).format(amount);
    } catch {
      return `${currencyCode} ${amount.toLocaleString()}`;
    }
  };

  const formatPhone = (phone: string): string => {
    if (!preset?.formats?.phone?.mask) return phone;
    return phone;
  };

  const formatDate = (date: Date | string): string => {
    if (!preset?.formats?.date) return new Date(date).toLocaleDateString();

    const d = new Date(date);
    const format = preset.formats.date;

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
