/* eslint-disable react-refresh/only-export-components */
/**
 * TenantContext
 * React context for current tenant info
 * Used by repository layer to scope queries
 */

import React, { createContext, useContext, ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { tenantResolver, TenantInfo } from "./TenantResolver";

/**
 * NOTE (V1 IMPLEMENTATION):
 * This system is architected to support multiple tenancy models (shared, per_schema).
 * However, the current V1 implementation ONLY supports the 'shared' schema model.
 * The `isolation_type` is resolved and available in `TenantInfo`, but the
 * data access layer (repositories) does not yet implement the schema-switching logic.
 * All queries currently target the `public` schema and rely on RLS for isolation.
 */

interface TenantContextValue {
  tenantInfo: TenantInfo | null;
  isLoading: boolean;
}

const TenantContext = createContext<TenantContextValue>({
  tenantInfo: null,
  isLoading: true,
});

export function TenantProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();

  const { data: tenantInfo, isLoading } = useQuery({
    queryKey: ["tenant-info", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return await tenantResolver.resolve(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 300000, // 5 minutes
  });

  return (
    <TenantContext.Provider value={{ tenantInfo: tenantInfo || null, isLoading }}>
      {children}
    </TenantContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTenantContext() {
  return useContext(TenantContext);
}
