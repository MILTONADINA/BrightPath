import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { backendApi } from "@/lib/api/backend-api-client";
import { normalizeCurrencyCode } from "@/lib/fee-currency";

async function fetchInvoiceCurrency(): Promise<string> {
  const { data } = await backendApi.get<{ currency?: unknown }>(
    "/organization/settings",
  );
  const currency = normalizeCurrencyCode(data?.currency);
  if (!currency) throw new Error("Tenant invoice currency is unavailable");
  return currency;
}

export function useInvoiceCurrency(open: boolean) {
  const { profile, isLoading: isAuthLoading } = useAuth();
  const tenantId = profile?.tenant_id;
  const query = useQuery({
    queryKey: ["invoice-currency", tenantId],
    queryFn: fetchInvoiceCurrency,
    enabled: open && !!tenantId,
    retry: false,
  });

  const missingTenant = open && !isAuthLoading && !tenantId;
  const currencyBlocked = query.isFetching || !!query.error;
  return {
    currency: currencyBlocked ? undefined : query.data,
    isCurrencyLoading:
      open && (isAuthLoading || (!!tenantId && query.isFetching)),
    currencyError: missingTenant
      ? new Error("Tenant context is unavailable")
      : query.error,
  };
}
