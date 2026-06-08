import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { BankAccount } from "@/lib/api/financial";

export function useBankAccounts() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["bank-accounts", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return financialApi.fetchBankAccounts();
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useBankTransactions(accountId?: string, limit = 50) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["bank-transactions", profile?.tenant_id, accountId, limit],
    queryFn: async () => {
      // Transactions are scoped to a specific bank account on the backend
      // (GET /finance/bank-accounts/:id/transactions). Without a selected
      // account there is no "all transactions" route, so return empty rather
      // than calling /:tenantId/transactions (404 / non-UUID).
      if (!accountId) return [];
      return financialApi.fetchBankTransactions(accountId, limit);
    },
    enabled: !!profile?.tenant_id && !!accountId,
  });
}

export function useSyncBankAccount() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (accountId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "bank_accounts", accountId);

      const result = await financialApi.syncBankAccount(accountId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "bank_account.synced",
        entityType: "bank_account",
        entityId: accountId,
        details: { synced: true },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bank-accounts"] });
      queryClient.invalidateQueries({ queryKey: ["bank-transactions"] });
      toast.success("Bank account synced successfully");
    },
    onError: async (error: Error) => {
      toast.error(`Failed to sync: ${error.message}`);
    },
  });
}
