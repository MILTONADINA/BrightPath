/**
 * useTenantConfig Hook
 * Provides type-safe access to tenant-specific configuration
 * Includes currency, phone, locale, and grading settings
 */

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useProfile } from "./useProfile";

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
  const { data: profile } = useProfile();
  const tenantId = profile?.tenant_id;

  const { data: config, isLoading } = useQuery({
    queryKey: ["tenant-config", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return DEFAULT_CONFIG;
      }

      const { data, error } = await supabase
        .from("tenants")
        .select("country_code, currency")
        .eq("id", tenantId)
        .maybeSingle();

      if (error) {
        console.error("Error fetching tenant config:", error);
        return DEFAULT_CONFIG;
      }

      if (!data) {
        return DEFAULT_CONFIG;
      }

      // Use tenant data to determine config (temporary: using defaults until tenant_config table exists)
      // TODO: Once tenant_config table is created, use actual stored config
      return DEFAULT_CONFIG;
    },
    enabled: !!tenantId || !profile, // Allow query when not authenticated for defaults
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  const formatCurrency = (amount: number, showSymbol = true): string => {
    const cfg = config?.currency || DEFAULT_CONFIG.currency;
    const formatted = amount.toLocaleString(undefined, {
      minimumFractionDigits: cfg.decimals,
      maximumFractionDigits: cfg.decimals,
    });

    if (!showSymbol) {
      return formatted;
    }

    return cfg.position === "before"
      ? `${cfg.symbol} ${formatted}`
      : `${formatted} ${cfg.symbol}`;
  };

  const formatPhone = (phone: string): string => {
    const cfg = config?.phone || DEFAULT_CONFIG.phone;
    
    // Remove all non-digit characters
    const digits = phone.replace(/\D/g, '');
    
    // If starts with country code, use as-is
    if (digits.startsWith(cfg.dial_code.replace('+', ''))) {
      return `${cfg.dial_code} ${digits.slice(cfg.dial_code.length - 1).replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3')}`;
    }
    
    // Otherwise, add dial code
    return `${cfg.dial_code} ${digits.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3')}`;
  };

  const validatePhone = (phone: string): boolean => {
    const cfg = config?.phone || DEFAULT_CONFIG.phone;
    const regex = new RegExp(cfg.validation_regex);
    return regex.test(phone);
  };

  const getGradeLabel = (score: number): string => {
    const cfg = config?.grading || DEFAULT_CONFIG.grading;
    const grade = cfg.grade_labels.find(
      (g) => score >= g.min && score <= g.max
    );
    return grade?.label || "N/A";
  };

  const isPassingGrade = (score: number): boolean => {
    const cfg = config?.grading || DEFAULT_CONFIG.grading;
    return score >= cfg.passing_grade;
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
