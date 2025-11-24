/**
 * TenantResolver
 * Maps tenant_id to schema_name and isolation type
 * Enables per-schema isolation without rewriting 100+ queries
 */

import { supabase } from "@/integrations/supabase/client";

/**
 * NOTE (V1 IMPLEMENTATION):
 * This system is architected to support multiple tenancy models (shared, per_schema).
 * However, the current V1 implementation ONLY supports the 'shared' schema model.
 * This resolver fetches the `isolation_type`, but the data access layer does not
 * yet implement the schema-switching logic required for 'per_schema' isolation.
 */

export type IsolationType = "shared" | "per_schema" | "per_database";

export interface TenantInfo {
  tenantId: string;
  schemaName: string | null;
  isolationType: "shared" | "per_schema" | "per_database";
}

class TenantResolverService {
  private cache: Map<string, TenantInfo> = new Map();
  private _cacheTTL = 300000; // 5 minutes - Reserved for future cache invalidation logic

  /**
   * Resolve tenant to schema
   */
  async resolve(tenantId: string): Promise<TenantInfo> {
    // Check cache
    const cached = this.cache.get(tenantId);
    if (cached) {
      return cached;
    }

    // Fetch from platform.tenants_registry
    try {
      // @ts-expect-error - platform schema not in types yet
      const { data, error } = await (supabase as Record<string, unknown>)
        .from("tenants_registry")
        .select("id, schema_name, isolation_type, migrated_at, created_at, updated_at, metadata")
        .eq("id", tenantId)
        .maybeSingle();

      if (error || !data) {
        // Tenant not in registry yet (legacy tenant)
        const info: TenantInfo = {
          tenantId,
          schemaName: null,
          isolationType: "shared",
        };
        this.cache.set(tenantId, info);
        return info;
      }

      const record = data as { id: string; schema_name: string | null; isolation_type: string };
      const info: TenantInfo = {
        tenantId: record.id,
        schemaName: record.schema_name,
        isolationType: record.isolation_type as "shared" | "per_schema" | "per_database",
      };

      this.cache.set(tenantId, info);
      return info;
    } catch (error) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.error("Error resolving tenant:", error);
      });
      // Fallback to shared
      return {
        tenantId,
        schemaName: null,
        isolationType: "shared",
      };
    }
  }

  /**
   * Register a new tenant with per-schema isolation
   */
  async registerTenant(tenantId: string, schemaName: string): Promise<void> {
    try {
      // @ts-expect-error - platform schema not in types yet
      const { error } = await (supabase as Record<string, unknown>)
        .from("tenants_registry")
        .insert({
          id: tenantId,
          schema_name: schemaName,
          isolation_type: "per_schema",
        } as Record<string, unknown>);

      if (error) throw error;

      // Update cache
      this.cache.set(tenantId, {
        tenantId,
        schemaName,
        isolationType: "per_schema",
      });
    } catch (error) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.error("Error registering tenant:", error);
      });
      throw error;
    }
  }

  clearCache(): void {
    this.cache.clear();
  }
}

export const tenantResolver = new TenantResolverService();
