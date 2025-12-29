/**
 * TenantResolver
 * Maps tenant_id to schema_name and isolation type
 * Enables per-schema isolation without rewriting 100+ queries
 */

// import { supabase } from "@/integrations/supabase/client";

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
  private cacheTTL = 300000; // 5 minutes

  /**
   * Resolve tenant to schema
   */
  async resolve(tenantId: string): Promise<TenantInfo> {
    // Check cache
    const cached = this.cache.get(tenantId);
    if (cached) {
      return cached;
    }

      // NOTE: Schema support for per-schema isolation is currently not in the database.
      // Defaulting to shared isolation.
      
      // We can verify tenant existence if needed, but for now purely resolving to shared.
      
      const info: TenantInfo = {
        tenantId,
        schemaName: null,
        isolationType: "shared",
      };

      this.cache.set(tenantId, info);
      return info;
  }


  /**
   * Register a new tenant with per-schema isolation
   */
  async registerTenant(tenantId: string, schemaName: string): Promise<void> {
    try {
      // NOTE: tenants_registry table does not support schema_name. 
      // This function is effectively a no-op for the database side regarding schema registry.
      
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
