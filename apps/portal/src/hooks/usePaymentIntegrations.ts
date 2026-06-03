import { useQuery } from "@tanstack/react-query";
import { fetchCountryIntegrationConfig, type CountryIntegrationConfig } from "@/lib/api/integrations";

export type { CountryIntegrationConfig };

export function usePaymentIntegrations(tenantId?: string) {
  return useQuery({
    queryKey: ["country-integration-config", tenantId],
    queryFn: async () => {
      if (!tenantId) return null;
      return await fetchCountryIntegrationConfig(tenantId);
    },
    enabled: !!tenantId,
  });
}
