/**
 * Feature Flags Service
 * Runtime toggles for Phase 1, 2, 3 features
 * Backed by platform.feature_flags table with in-memory cache
 */

import { supabase } from "@/integrations/supabase/client.ts";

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
  | "multilingual_packs";

interface FeatureFlag {
  key: string;
  value: boolean | Record<string, unknown>;
  description?: string;
  updated_at: string;
}

class FeatureFlagsService {
  private cache: Map<string, { value: boolean | Record<string, unknown>; expiresAt: number }> = new Map();
  private cacheTTL = 60000; // 60 seconds

  /**
   * Check if a feature flag is enabled
   * Uses in-memory cache with TTL, env var overrides
   */
  async isEnabled(key: FeatureFlagKey): Promise<boolean> {
    // Env var override takes precedence (for emergency rollback)
    const envKey = `VITE_FF_${key.toUpperCase()}`;
    const envValue = import.meta.env[envKey];
    if (envValue !== undefined) {
      return envValue === "true" || envValue === true;
    }

    // Check cache
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return typeof cached.value === "boolean" ? cached.value : false;
    }

    // Fetch from database
    try {
      // @ts-expect-error - platform schema not in types yet
      const { data, error } = await (supabase as Record<string, unknown>)
        .from("feature_flags")
        .select("value")
        .eq("key", key)
        .single();

      if (error) throw error;

      const value = (data as { value?: boolean | Record<string, unknown> })?.value;
      const enabled = typeof value === "boolean" ? value : value === true;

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
   */
  async getAll(): Promise<FeatureFlag[]> {
    try {
      // @ts-expect-error - platform schema not in types yet
      const { data, error } = await (supabase as Record<string, unknown>)
        .from("feature_flags")
        .select("id, name, tier_required, description, created_at")
        .order("name");

      if (error) throw error;

      return ((data as Array<{ key: string; value: boolean | Record<string, unknown>; description?: string; updated_at: string }>) || []).map((flag) => ({
        key: flag.key,
        value: flag.value,
        description: flag.description || undefined,
        updated_at: flag.updated_at,
      }));
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error fetching feature flags:", error);
      return [];
    }
  }

  /**
   * Toggle a feature flag (platform admin only)
   */
  async toggle(key: FeatureFlagKey, value: boolean): Promise<void> {
    try {
      // @ts-expect-error - platform schema not in types yet
      const { error } = await (supabase as Record<string, unknown>)
        .from("feature_flags")
        .update({ value } as Record<string, unknown>)
        .eq("key", key);

      if (error) throw error;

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
