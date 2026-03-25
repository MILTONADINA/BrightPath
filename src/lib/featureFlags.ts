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
  | "multilingual_packs";

interface FeatureFlag {
  key: string;
  value: boolean;
  conditions?: Record<string, unknown>;
  description?: string;
  updated_at: string;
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
    const envKey = `VITE_FF_${key.toUpperCase()}`;
    const envValue = import.meta.env[envKey];
    if (envValue !== undefined) {
      return envValue === "true" || envValue === true;
    }

    // Check cache
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    // Fetch from backend API
    try {
      // TODO: Create backend endpoint GET /platform/feature-flags/:key
      const { data } = await backendApi.get<{ is_enabled: boolean }>(`/platform/feature-flags/${key}`);

      const enabled = data?.is_enabled ?? false;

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
      // TODO: Create backend endpoint GET /platform/feature-flags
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
      // TODO: Create backend endpoint PATCH /platform/feature-flags/:key
      await backendApi.patch(`/platform/feature-flags/${key}`, { is_enabled: value });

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
