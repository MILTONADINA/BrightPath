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
      return financialApi.fetchBankAccounts(profile.tenant_id);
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
      return financialApi.fetchBankTransactions(profile.tenant_id, accountId, limit);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useSyncBankAccount() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (accountId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "bank_accounts", accountId);

      const result = await financialApi.syncBankAccount(accountId, profile.tenant_id);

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
