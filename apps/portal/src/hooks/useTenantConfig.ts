/**
 * useTenantConfig Hook
 * Provides type-safe access to tenant-specific configuration
 * Includes currency, phone, locale, and grading settings
 */

import { useQuery } from "@tanstack/react-query";
import * as tenantApi from "@/lib/api/tenant";
// `@/lib/utils.formatCurrency` — not `@/lib/payments/currency` — is the portal's
// code→symbol authority: every other `pages/finance` screen formats money with
// it (FinanceDashboard, BillingDashboard, Reconciliation, BankAccounts, …, and
// `lib/fee-currency.ts` builds on it), while `lib/payments/currency` is imported
// by a single page and its `Currency` union rejects codes `tenants.currency`
// legitimately holds (RWF, EUR, …). Reading the symbol back from it keeps this
// hook from forking a seventh symbol table.
import { formatCurrency as formatMoneyByCode } from "@/lib/utils";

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

const ISO_CURRENCY_CODE = /^[A-Z]{3}$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Read the rendered symbol back out of the canonical money formatter. */
function symbolForCode(code: string): string {
  // Drop digits, any space (incl. NBSP/narrow NBSP), bidi format marks and
  // group/decimal separators — whatever survives is the currency sign.
  const symbol = formatMoneyByCode(0, code).replace(/[\p{N}\p{Zs}\p{Cf}.,]/gu, "");
  return symbol || code;
}

function currencyFromCode(code: string): CurrencyConfig {
  if (code === DEFAULT_CONFIG.currency.code) return DEFAULT_CONFIG.currency;
  return {
    ...DEFAULT_CONFIG.currency,
    code,
    symbol: symbolForCode(code),
    name: code,
  };
}

function asIsoCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return ISO_CURRENCY_CODE.test(code) ? code : null;
}

/**
 * `GET /organization/config/detailed` returns the tenant's localization columns
 * FLAT, and `currency` is an ISO-4217 code STRING ("NGN") because
 * `tenants.currency` is `String @db.VarChar(3)` (backend/prisma/schema.prisma) —
 * it is not a `CurrencyConfig` object. Spreading that string over the Kenyan
 * default yielded `{ ...KES, 0: "N", 1: "G", 2: "N" }`: `symbol` stayed "KSh",
 * so every tenant's money was labelled in Kenyan shillings. Convert the code
 * into a `CurrencyConfig` here, at the boundary, once — not at each display site.
 * An explicit object (should a tenant ever persist one under `settings.config`)
 * still wins field-by-field over the code-derived defaults.
 */
function normalizeCurrency(raw: unknown): CurrencyConfig {
  const directCode = asIsoCode(raw);
  if (directCode) return currencyFromCode(directCode);
  if (isPlainObject(raw)) {
    const nestedCode = asIsoCode(raw.code);
    const base = nestedCode ? currencyFromCode(nestedCode) : DEFAULT_CONFIG.currency;
    return { ...base, ...(raw as Partial<CurrencyConfig>) };
  }
  return DEFAULT_CONFIG.currency;
}

/**
 * Same hazard as `currency`: the flat payload can carry a scalar where a nested
 * object is expected, and spreading a scalar injects index keys instead of
 * failing. Only merge when the value really is an object.
 */
function mergeSection<T>(defaults: T, raw: unknown): T {
  return isPlainObject(raw) ? { ...defaults, ...(raw as Partial<T>) } : defaults;
}

/**
 * `GET /organization/config/detailed` emits timezone/language/date_format as
 * FLAT canonical tenant columns, not under `locale`. The old nested-only merge
 * therefore left every tenant on the Nairobi default and made calendar-day
 * decisions disagree with the backend. Preserve any nested presentation keys,
 * but let the canonical flat columns win field-by-field (INV-TIME-001).
 */
function normalizeLocale(
  raw: unknown,
  flat: Record<string, unknown>,
): LocaleConfig {
  const base = mergeSection(DEFAULT_CONFIG.locale, raw);
  const stringValue = (value: unknown) =>
    typeof value === "string" && value.trim() ? value.trim() : undefined;
  return {
    ...base,
    timezone: stringValue(flat.timezone) ?? base.timezone,
    language: stringValue(flat.language) ?? base.language,
    date_format: stringValue(flat.date_format) ?? base.date_format,
  };
}

export function useTenantConfig() {
  const { data: config, isLoading } = useQuery({
    queryKey: ["tenant-config"],
    queryFn: async () => {
      const tenantId = await tenantApi.getTenantIdFromAuth();

      if (!tenantId) {
        return DEFAULT_CONFIG;
      }

      try {
        const configData = await tenantApi.fetchTenantConfigTable(tenantId);

        if (!configData) {
          return DEFAULT_CONFIG;
        }

        // Normalize the wire shape into TenantConfig, filling any gap with the
        // defaults. Never blind-spread: the payload is flat and scalar-valued.
        const tenantConfig = configData as Record<string, unknown>;
        return {
          currency: normalizeCurrency(tenantConfig.currency),
          phone: mergeSection(DEFAULT_CONFIG.phone, tenantConfig.phone),
          locale: normalizeLocale(tenantConfig.locale, tenantConfig),
          grading: mergeSection(DEFAULT_CONFIG.grading, tenantConfig.grading),
        } satisfies TenantConfig;
      } catch {
        // Use prodConsole for production safety
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error fetching tenant config");
        return DEFAULT_CONFIG;
      }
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
