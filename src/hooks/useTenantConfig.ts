/**
 * useTenantConfig Hook
 * Provides type-safe access to tenant-specific configuration
 * Includes currency, phone, locale, and grading settings
 */

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
  decimals: number;
  position: "before" | "after";
}

export interface PhoneConfig {
  country_code: string;
  dial_code: string;
  format: string;
  validation_regex: string;
  example: string;
}

export interface LocaleConfig {
  code: string;
  language: string;
  date_format: string;
  time_format: "12h" | "24h";
  first_day_of_week: 0 | 1;
  timezone: string;
}

export interface GradingConfig {
  system: "percentage" | "gpa" | "letter" | "custom";
  scale_min: number;
  scale_max: number;
  passing_grade: number;
  grade_labels: Array<{
    min: number;
    max: number;
    label: string;
    description: string;
  }>;
}

export interface TenantConfig {
  currency: CurrencyConfig;
  phone: PhoneConfig;
  locale: LocaleConfig;
  grading: GradingConfig;
}

// Default configuration (Kenya)
const DEFAULT_CONFIG: TenantConfig = {
  currency: {
    code: "KES",
    symbol: "KSh",
    name: "Kenyan Shilling",
    decimals: 2,
    position: "before",
  },
  phone: {
    country_code: "KE",
    dial_code: "+254",
    format: "+254 XXX XXX XXX",
    validation_regex: "^\\+254[17]\\d{8}$",
    example: "+254712345678",
  },
  locale: {
    code: "en-KE",
    language: "en",
    date_format: "DD/MM/YYYY",
    time_format: "24h",
    first_day_of_week: 1,
    timezone: "Africa/Nairobi",
  },
  grading: {
    system: "percentage",
    scale_min: 0,
    scale_max: 100,
    passing_grade: 50,
    grade_labels: [
      { min: 80, max: 100, label: "A", description: "Excellent" },
      { min: 70, max: 79, label: "B", description: "Very Good" },
      { min: 60, max: 69, label: "C", description: "Good" },
      { min: 50, max: 59, label: "D", description: "Satisfactory" },
      { min: 0, max: 49, label: "E", description: "Fail" },
    ],
  },
};

export function useTenantConfig() {
  // Get tenant_id from current user's profile
  const getTenantId = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .maybeSingle();

    return data?.tenant_id || null;
  };

  const { data: config, isLoading } = useQuery({
    queryKey: ["tenant-config"],
    queryFn: async () => {
      const tenantId = await getTenantId();

      if (!tenantId) {
        return DEFAULT_CONFIG;
      }

      const { data, error } = await supabase
        .from("tenant_config")
        .select("config")
        .eq("tenant_id", tenantId)
        .maybeSingle();

      if (error) {
        // Use prodConsole for production safety
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error fetching tenant config:", error);
        return DEFAULT_CONFIG;
      }

      if (!data || !data.config) {
        return DEFAULT_CONFIG;
      }

      // Merge with defaults to ensure all fields present
      const tenantConfig = data.config as Record<string, unknown>;
      return {
        currency: { ...DEFAULT_CONFIG.currency, ...tenantConfig.currency },
        phone: { ...DEFAULT_CONFIG.phone, ...tenantConfig.phone },
        locale: { ...DEFAULT_CONFIG.locale, ...tenantConfig.locale },
        grading: { ...DEFAULT_CONFIG.grading, ...tenantConfig.grading },
      };
    },
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  const formatCurrency = (amount: number, showSymbol = true): string => {
    const currencyConfig = config?.currency || DEFAULT_CONFIG.currency;
    const formatted = amount.toLocaleString(undefined, {
      minimumFractionDigits: currencyConfig.decimals,
      maximumFractionDigits: currencyConfig.decimals,
    });

    if (!showSymbol) {
      return formatted;
    }

    return currencyConfig.position === "before"
      ? `${currencyConfig.symbol} ${formatted}`
      : `${formatted} ${currencyConfig.symbol}`;
  };

  const formatPhone = (phone: string): string => {
    const phoneConfig = config?.phone || DEFAULT_CONFIG.phone;

    // Remove all non-digit characters
    const digits = phone.replace(/\D/g, "");

    // If starts with country code, use as-is
    if (digits.startsWith(phoneConfig.dial_code.replace("+", ""))) {
      return `${phoneConfig.dial_code} ${digits
        .slice(phoneConfig.dial_code.length - 1)
        .replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3")}`;
    }

    // Otherwise, add dial code
    return `${phoneConfig.dial_code} ${digits.replace(
      /(\d{3})(\d{3})(\d{3})/,
      "$1 $2 $3"
    )}`;
  };

  const validatePhone = (phone: string): boolean => {
    const phoneConfig = config?.phone || DEFAULT_CONFIG.phone;
    const regex = new RegExp(phoneConfig.validation_regex);
    return regex.test(phone);
  };

  const getGradeLabel = (score: number): string => {
    const gradingConfig = config?.grading || DEFAULT_CONFIG.grading;
    const grade = gradingConfig.grade_labels.find(
      (g) => score >= g.min && score <= g.max
    );
    return grade?.label || "N/A";
  };

  const isPassingGrade = (score: number): boolean => {
    const gradingConfig = config?.grading || DEFAULT_CONFIG.grading;
    return score >= gradingConfig.passing_grade;
  };

  return {
    config: config || DEFAULT_CONFIG,
    currency: config?.currency || DEFAULT_CONFIG.currency,
    phone: config?.phone || DEFAULT_CONFIG.phone,
    locale: config?.locale || DEFAULT_CONFIG.locale,
    grading: config?.grading || DEFAULT_CONFIG.grading,
    isLoading,

    // Helper functions
    formatCurrency,
    formatPhone,
    validatePhone,
    getGradeLabel,
    isPassingGrade,
  };
}
