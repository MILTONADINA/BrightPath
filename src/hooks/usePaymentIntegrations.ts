import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface CountryIntegrationConfig {
  id: string;
  name: string;
  payment_gateways?: Array<{
    provider: string;
    name: string;
    is_active: boolean;
    config?: unknown;
  }>;
}

export function usePaymentIntegrations(tenantId?: string) {
  return useQuery({
    queryKey: ["country-integration-config", tenantId],
    queryFn: async () => {
      const { data: tenant } = await supabase
        .from("tenants")
        .select("country_code")
        .eq("id", tenantId)
        .single();

      if (!tenant) return null;

      const { data: preset } = await supabase
        .from("country_presets")
        .select("id, name, payment_gateways")
        .eq("id", tenant.country_code)
        .single();

      return preset as CountryIntegrationConfig | null;
    },
    enabled: !!tenantId,
  });
}
