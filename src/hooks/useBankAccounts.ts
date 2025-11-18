import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

export function useBankAccounts() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["bank-accounts", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("bank_accounts")
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useBankTransactions(accountId?: string, limit = 50) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["bank-transactions", profile?.tenant_id, accountId, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      let query = supabase
        .from("bank_transactions")
        .select(`
          *,
          bank_accounts!inner(
            id,
            name,
            bank_name,
            account_number
          )
        `)
        .eq("bank_accounts.tenant_id", profile.tenant_id)
        .order("transaction_date", { ascending: false })
        .limit(limit);

      if (accountId) {
        query = query.eq("bank_account_id", accountId);
      }

      const { data, error } = await query;

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useSyncBankAccount() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (accountId: string) => {
      if (!profile?.tenant_id) {
        throw new Error("Tenant information not found");
      }

      // Call edge function to sync bank account
      const { data, error } = await supabase.functions.invoke("sync-bank-account", {
        body: {
          accountId,
          tenantId: profile.tenant_id,
        },
      });

      if (error) throw error;
      if (!data?.success) {
        throw new Error(data?.error || "Failed to sync bank account");
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bank-accounts"] });
      queryClient.invalidateQueries({ queryKey: ["bank-transactions"] });
      toast.success("Bank account synced successfully");
    },
    onError: async (error: Error) => {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to sync bank account:", error);
      toast.error(`Failed to sync: ${error.message}`);
    },
  });
}

