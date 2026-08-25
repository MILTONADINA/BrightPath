/**
 * useTenantConfig Hook
 * Provides type-safe access to tenant-specific configuration
 * Includes currency, phone, locale, and grading settings
 */

import { useQuery } from "@tanstack/react-query";
import * as tenantApi from "@/lib/api/tenant";
import { exactMoneyDisplayNumber } from "@/lib/exact-money";
// `@/lib/utils.formatCurrency` — not `@/lib/payments/currency` — is the portal's
// code→symbol authority: every other `pages/finance` screen formats money with
// it (FinanceDashboard, BillingDashboard, Reconciliation, BankAccounts, …, and
// `lib/fee-currency.ts` builds on it), while `lib/payments/currency` is imported
// by a single page and its `Currency` union rejects codes `tenants.currency`
// legitimately holds (RWF, EUR, …). Reading the symbol back from it keeps this
// hook from forking a seventh symbol table.
import {
  UNAVAILABLE_CONFIG,
  normalizeTenantConfig,
  type CurrencyConfig,
  type PhoneConfig,
  type LocaleConfig,
  type GradingConfig,
  type TenantConfig,
} from './tenant-config-helper';

export type { CurrencyConfig, PhoneConfig, LocaleConfig, GradingConfig, TenantConfig };

export function useTenantConfig() {
  const query = useQuery({
    queryKey: ["tenant-config", "authenticated-self"],
    queryFn: async () => {
      // This endpoint is JWT-self scoped. Calling the old /auth/context helper
      // first always produced null because that backend route does not exist.
      const configData = await tenantApi.fetchTenantConfigTable();
      return normalizeTenantConfig(configData);
    },
    staleTime: 1000 * 60 * 60, // 1 hour
  });
  const config = query.data;
  const effectiveConfig = config ?? UNAVAILABLE_CONFIG;

  const formatCurrency = (amount: unknown, showSymbol = true): string => {
    const currencyConfig = effectiveConfig.currency;
    const displayAmount = exactMoneyDisplayNumber(amount);
    if (displayAmount === null) return "Amount unavailable";
    const formatted = displayAmount.toLocaleString(undefined, {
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
    const phoneConfig = effectiveConfig.phone;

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
    const phoneConfig = effectiveConfig.phone;
    const regex = new RegExp(phoneConfig.validation_regex);
    return regex.test(phone);
  };

  const getGradeLabel = (score: number): string => {
    const gradingConfig = effectiveConfig.grading;
    const grade = gradingConfig.grade_labels.find(
      (g) => score >= g.min && score <= g.max
    );
    return grade?.label || "N/A";
  };

  const isPassingGrade = (score: number): boolean => {
    const gradingConfig = effectiveConfig.grading;
    return score >= gradingConfig.passing_grade;
  };

  return {
    config: config ?? null,
    currency: effectiveConfig.currency,
    phone: effectiveConfig.phone,
    locale: effectiveConfig.locale,
    grading: effectiveConfig.grading,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    availability: query.isLoading ? 'pending' : query.isError ? 'error' : 'ready',

    // Helper functions
    formatCurrency,
    formatPhone,
    validatePhone,
    getGradeLabel,
    isPassingGrade,
  };
}
