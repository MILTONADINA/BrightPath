import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { PaymentGateway, PaymentTransaction } from "@/lib/api/financial";
/** Gateway provider kind, as reported on {@link financialApi.PaymentGateway.type}. */
export type PaymentProvider = financialApi.PaymentGateway["type"];

export function usePaymentGateways() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const gatewaysQuery = useQuery({
    queryKey: ["payment-gateways"],
    queryFn: async () => {
      return financialApi.fetchPaymentGateways();
    },
  });

  const configureGateway = useMutation({
    mutationFn: async (params: {
      gatewayId: string;
      provider: PaymentProvider;
      config: Record<string, unknown>;
      is_test_mode?: boolean;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "payment_gateways");

      const result = await financialApi.configurePaymentGateway(params.gatewayId, params.config);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "payment_gateway.configured",
        entityType: "payment_gateway",
        entityId: result?.id,
        details: { provider: params.provider, isTestMode: params.is_test_mode },
      });

      return result;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["payment-gateways"] });
      toast({
        title: "Gateway Configured",
        description: "Payment gateway has been set up",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error configuring gateway",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const toggleGateway = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "update", "payment_gateways", id);

      const result = await financialApi.togglePaymentGateway(id, is_active);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: is_active ? "payment_gateway.activated" : "payment_gateway.deactivated",
        entityType: "payment_gateway",
        entityId: id,
        details: { is_active },
      });

      return result;
    },
    onSuccess: (_, { is_active }) => {
      void queryClient.invalidateQueries({ queryKey: ["payment-gateways"] });
      toast({
        title: is_active ? "Gateway Activated" : "Gateway Deactivated",
        description: `Payment gateway has been ${is_active ? "enabled" : "disabled"}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error toggling gateway",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    gateways: gatewaysQuery.data,
    isLoading: gatewaysQuery.isLoading,
    error: gatewaysQuery.error,
    refetch: gatewaysQuery.refetch,
    configureGateway: configureGateway.mutate,
    toggleGateway: toggleGateway.mutate,
  };
}

export function usePaymentTransactions(filters?: { status?: string; invoice_id?: string }) {
  const query = useQuery({
    queryKey: ["payment-transactions", filters],
    queryFn: async () => {
      return financialApi.fetchPaymentTransactions(filters);
    },
  });

  return {
    transactions: query.data?.transactions,
    aggregates: query.data?.aggregates,
    settledAggregates: query.data?.settledAggregates,
    total: query.data?.total,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
