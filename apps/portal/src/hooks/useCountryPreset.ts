import { useEffect, useState, useCallback, useRef } from "react";
import * as tenantApi from "@/lib/api/tenant";
import { useToast } from "@/hooks/useToast";
import { exactMoneyDisplayNumber } from "@/lib/exact-money";

// Re-export types from API
export type { DetailedCountryPreset } from "@/lib/api/tenant";

export function useCountryPreset(tenantId?: string) {
  const [preset, setPreset] = useState<tenantApi.DetailedCountryPreset | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const { toast } = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const loadCountryPreset = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (!tenantId) {
        setPreset(null);
        setIsLoading(false);
        return;
      }

      // Get tenant's country preset
      const countryPresetId = await tenantApi.getTenantCountryPresetId(tenantId);

      if (!countryPresetId) {
        setPreset(null);
        setIsLoading(false);
        return;
      }

      // Get country preset details
      const presetData = await tenantApi.fetchDetailedCountryPreset(countryPresetId);

      setPreset(presetData);
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error loading country preset:", error);
      const message = error instanceof Error ? error.message : "Unknown error";
      setError(error);
      toastRef.current({
        title: "Error loading country settings",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    void loadCountryPreset(); // void: loadCountryPreset catches, logs and toasts its own errors
  }, [loadCountryPreset]);

  const formatCurrency = (amount: unknown): string => {
    const displayAmount = exactMoneyDisplayNumber(amount);
    if (displayAmount === null) return "Amount unavailable";
    if (!preset?.currency) return displayAmount.toString();

    const currencyCode = preset.currency;

    try {
      return new Intl.NumberFormat("en-" + (preset.country_code || (preset.id?.length === 2 ? preset.id : "US")), {
        style: "currency",
        currency: currencyCode,
      }).format(displayAmount);
    } catch {
      return `${currencyCode} ${displayAmount.toLocaleString()}`;
    }
  };

  // Country presets carry no phone mask yet, so numbers are shown as entered.
  const formatPhone = (phone: string): string => phone;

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
    return [];
  };

  const getEducationLevels = () => {
    return [];
  };

  const getExamBoards = () => {
    return [];
  };

  return {
    preset,
    isLoading,
    error,
    formatCurrency,
    formatPhone,
    formatDate,
    getGradeScales,
    getEducationLevels,
    getExamBoards,
    reload: loadCountryPreset,
    refetch: loadCountryPreset,
  };
}
