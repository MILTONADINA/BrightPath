import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";

export type PaymentProvider = "mpesa" | "stripe" | "paypal" | "flutterwave" | "paystack";

export interface PaymentGateway {
  id: string;
  tenant_id: string;
  provider: PaymentProvider;
  config: unknown;
  is_active: boolean;
  is_test_mode: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaymentTransaction {
  id: string;
  tenant_id: string;
  invoice_id?: string;
  payment_gateway_id: string;
  external_transaction_id?: string;
  amount: number;
  currency: string;
  status: "pending" | "processing" | "completed" | "failed" | "refunded";
  payment_method?: string;
  metadata?: Record<string, unknown>;
  error_message?: string;
  created_at: string;
  completed_at?: string;
}

export function usePaymentGateways() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: gateways, isLoading } = useQuery({
    queryKey: ["payment-gateways"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payment_gateways")
        .select("id, tenant_id, provider, config, is_active, is_test_mode, created_at, updated_at")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as unknown as PaymentGateway[];
    },
  });

  const configureGateway = useMutation({
    mutationFn: async (params: {
      provider: PaymentProvider;
      config: unknown;
      is_test_mode?: boolean;
    }) => {
      const { data, error } = await supabase
        .from("payment_gateways")
        .upsert({
          provider: params.provider,
          config: params.config,
          is_test_mode: params.is_test_mode ?? true,
          is_active: false,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payment-gateways"] });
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
      const { data, error } = await supabase
        .from("payment_gateways")
        .update({ is_active })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, { is_active }) => {
      queryClient.invalidateQueries({ queryKey: ["payment-gateways"] });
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
    gateways,
    isLoading,
    configureGateway: configureGateway.mutate,
    toggleGateway: toggleGateway.mutate,
  };
}

export function usePaymentTransactions(filters?: { status?: string; invoice_id?: string }) {
  const { data: transactions, isLoading } = useQuery({
    queryKey: ["payment-transactions", filters],
    queryFn: async () => {
      let query = supabase
        .from("payment_transactions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

      if (filters?.status) {
        query = query.eq("status", filters.status);
      }
      if (filters?.invoice_id) {
        query = query.eq("invoice_id", filters.invoice_id);
      }

      const { data, error } = await query;

      if (error) throw error;
      return (data || []) as unknown as PaymentTransaction[];
    },
  });

  return { transactions, isLoading };
}
