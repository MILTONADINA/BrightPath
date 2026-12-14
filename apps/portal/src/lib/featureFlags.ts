/**
 * Feature Flags Service
 * Runtime toggles for Phase 1, 2, 3 features
 * Backed by platform.feature_flags table with in-memory cache
 */

import { backendApi } from "@/lib/api/backendApi";

type FeatureFlagKey =
  // Phase 1
  | "per_schema_isolation"
  | "entitlements_v1"
  | "otp_signup"
  | "platform_console"
  | "networks_flow"
  | "payments_skeleton"
  | "consents_enforcement"
  // Phase 2
  | "payments_webhooks"
  | "offline_packs"
  // Phase 3
  | "analytics_kpis"
  | "multilingual_packs"
  // SG-10 feature flags
  | "realtime-messaging"
  | "advanced-analytics"
  | "bulk-sms"
  | "mobile-money-payments"
  | "parent-portal"
  // Feature 52 cohort exports (OFF by default; no V1 profile enables exports)
  | "cohort-exports";

export interface FeatureFlag {
  key: string;
  value: boolean;
  conditions?: Record<string, unknown>;
  description?: string;
  updated_at: string;
}

function isMissingPrimaryFeatureFlagRoute(error: unknown): boolean {
  return (error as { response?: { status?: number } })?.response?.status === 404;
}

class FeatureFlagsService {
  private cache: Map<string, { value: boolean; expiresAt: number }> = new Map();
  private cacheTTL = 60000; // 60 seconds

  /**
   * Check if a feature flag is enabled
   * Uses in-memory cache with TTL, env var overrides
   */
  async isEnabled(key: FeatureFlagKey): Promise<boolean> {
    // Env var override takes precedence (for emergency rollback)
    // Project the closed flag vocabulary: a computed import.meta.env lookup
    // causes Vite to serialize every public-prefixed builder input (SEC-072).
    const envOverrides: Record<FeatureFlagKey, string | boolean | undefined> = {
      per_schema_isolation: import.meta.env.VITE_FF_PER_SCHEMA_ISOLATION,
      entitlements_v1: import.meta.env.VITE_FF_ENTITLEMENTS_V1,
      otp_signup: import.meta.env.VITE_FF_OTP_SIGNUP,
      platform_console: import.meta.env.VITE_FF_PLATFORM_CONSOLE,
      networks_flow: import.meta.env.VITE_FF_NETWORKS_FLOW,
      payments_skeleton: import.meta.env.VITE_FF_PAYMENTS_SKELETON,
      consents_enforcement: import.meta.env.VITE_FF_CONSENTS_ENFORCEMENT,
      payments_webhooks: import.meta.env.VITE_FF_PAYMENTS_WEBHOOKS,
      offline_packs: import.meta.env.VITE_FF_OFFLINE_PACKS,
      analytics_kpis: import.meta.env.VITE_FF_ANALYTICS_KPIS,
      multilingual_packs: import.meta.env.VITE_FF_MULTILINGUAL_PACKS,
      "realtime-messaging": import.meta.env.VITE_FF_REALTIME_MESSAGING,
      "advanced-analytics": import.meta.env.VITE_FF_ADVANCED_ANALYTICS,
      "bulk-sms": import.meta.env.VITE_FF_BULK_SMS,
      "mobile-money-payments": import.meta.env.VITE_FF_MOBILE_MONEY_PAYMENTS,
      "parent-portal": import.meta.env.VITE_FF_PARENT_PORTAL,
      "cohort-exports": import.meta.env.VITE_FF_COHORT_EXPORTS,
    };
    const envValue = envOverrides[key];
    if (envValue !== undefined) {
      return envValue === "true" || envValue === true;
    }

    // Check cache
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    // Fetch all flags from the SG-10 feature-flags endpoint (tenant-aware)
    try {
      const allFlags = await this.getAll();
      const flag = allFlags.find((f) => f.key === key);
      const enabled = flag?.value ?? false;

      // Update cache
      this.cache.set(key, {
        value: enabled,
        expiresAt: Date.now() + this.cacheTTL,
      });

      return enabled;
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error(`Error fetching feature flag ${key}:`, error);
      return false; // Fail closed
    }
  }

  /**
   * Get all feature flags (for admin UI)
   * Uses the SG-10 /feature-flags endpoint which returns tenant-aware results.
   */
  async getAll(): Promise<FeatureFlag[]> {
    try {
      const { data } = await backendApi.get<Array<{
        key: string;
        name: string;
        description: string | null;
        default_enabled: boolean;
        enabled: boolean;
        has_override: boolean;
      }>>("/feature-flags");

      return (data || []).map((flag) => ({
        key: flag.key,
        value: flag.enabled,
        description: flag.description || undefined,
        updated_at: new Date().toISOString(),
      }));
    } catch (error) {
      // The legacy endpoint is a compatibility bridge only. An outage,
      // authorization failure, or timeout on the canonical route must remain an
      // error; trying another route and returning [] would turn it into a fake
      // empty inventory (INV-TRUTH-001).
      if (!isMissingPrimaryFeatureFlagRoute(error)) throw error;

      try {
        const { data } = await backendApi.get<Array<{
          name: string;
          is_enabled: boolean;
          conditions: Record<string, unknown> | null;
          description: string | null;
          updated_at: string | null;
        }>>("/platform/feature-flags");

        return (data || []).map((flag) => ({
          key: flag.name,
          value: flag.is_enabled ?? false,
          conditions: flag.conditions || undefined,
          description: flag.description || undefined,
          updated_at: flag.updated_at || new Date().toISOString(),
        }));
      } catch (legacyError) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error fetching feature flags from legacy endpoint:", legacyError);
        throw legacyError;
      }
    }
  }

  /**
   * Toggle a feature flag global default (platform admin only). Takes any
   * stored flag key, since the platform console lists the flags it is served.
   */
  async toggle(key: string, value: boolean): Promise<void> {
    try {
      await backendApi.patch(`/feature-flags/${key}`, { default_enabled: value });

      // Invalidate cache
      this.cache.delete(key);
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error(`Error toggling feature flag ${key}:`, error);
      throw error;
    }
  }

  /**
   * Clear cache (for testing or manual refresh)
   */
  clearCache(): void {
    this.cache.clear();
  }
}

export const featureFlags = new FeatureFlagsService();

/**
 * Hook for using feature flags in React components
 */
export { useFeatureFlag } from "@/hooks/useFeatureFlag";
