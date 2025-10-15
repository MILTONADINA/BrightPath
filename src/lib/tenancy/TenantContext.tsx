/**
 * TenantContext
 * React context for current tenant info
 * Used by repository layer to scope queries
 */

import React, { createContext, useContext, ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { tenantResolver, TenantInfo } from "./TenantResolver";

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

export function useTenantContext() {
  return useContext(TenantContext);
}
