/**
 * Stores/Inventory Module Hooks
 *
 * Provides CRUD operations for store items, transactions, and requisitions.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as storesApi from "@/lib/api/stores";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

// Re-export types from API
export type {
  StoreItem,
  StoreTransaction,
  StoreRequisition,
  StoresStats,
  CreateTransactionInput
} from "@/lib/api/stores";

// ============================================
// Stats Hooks
// ============================================

export function useStoresStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["stores-stats", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return storesApi.fetchStoresStats(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

// ============================================
// Store Item Hooks
// ============================================

export function useStoreItems(searchTerm?: string, limit = 50, page = 1) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["store-items", profile?.tenant_id, searchTerm, limit, page],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return storesApi.fetchStoreItems(profile.tenant_id, searchTerm, limit, page);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCompleteStoreItemsForReport(enabled: boolean, searchTerm?: string) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["store-items-complete-report", profile?.tenant_id, searchTerm],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return storesApi.fetchAllStoreItemsForReport(profile.tenant_id, searchTerm);
    },
    enabled: enabled && !!profile?.tenant_id,
    staleTime: 60 * 1000,
  });
}

export function useStoreItem(itemId?: string) {
  return useQuery({
    queryKey: ["store-item", itemId],
    queryFn: async () => {
      if (!itemId) throw new Error("Item ID required");
      return storesApi.fetchStoreItem(itemId);
    },
    enabled: !!itemId,
    staleTime: 10 * 60 * 1000,
  });
}

// ============================================
// Store Transaction Hooks
// ============================================

export function useStoreTransactions(limit?: number) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["store-transactions", profile?.tenant_id, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return storesApi.fetchStoreTransactions(profile.tenant_id, limit);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 1 * 60 * 1000,
  });
}

export function useAdjustStock() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      itemId: string;
      quantity: number;
      action: 'in' | 'out';
      reason: string;
      reference?: string;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "store_transaction");

      const result = await storesApi.adjustStock(
        profile.tenant_id,
        input.itemId,
        input.quantity,
        input.action,
        input.reason,
        input.reference
      );

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: input.action === 'in' ? "store.stock_in" : "store.stock_out",
        entityType: "store_item",
        entityId: input.itemId,
        details: { quantity: input.quantity, reason: input.reason },
      });

      return result;
    },
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["store-items"] }),
        queryClient.invalidateQueries({ queryKey: ["store-transactions"] }),
        queryClient.invalidateQueries({ queryKey: ["stores-stats"] }),
      ]);
      toast.success(variables.action === 'in' ? "Stock added successfully" : "Stock issued successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update stock: ${error.message}`);
    },
  });
}

// ============================================
// Store Requisition Hooks
// ============================================

export function useStoreRequisitions(status?: storesApi.StoreRequisition['status']) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["store-requisitions", profile?.tenant_id, status],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return storesApi.fetchStoreRequisitions(profile.tenant_id, status);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 1 * 60 * 1000,
  });
}

export function useProcessRequisition() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ requisitionId, status }: { requisitionId: string; status: 'approved' | 'rejected' }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "store_requisition", requisitionId);

      const result = await storesApi.processRequisition(requisitionId, status);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: `requisition.${status}`,
        entityType: "store_requisition",
        entityId: requisitionId,
        details: { status },
      });

      return result;
    },
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["store-requisitions"] }),
        queryClient.invalidateQueries({ queryKey: ["stores-stats"] }),
      ]);
      toast.success(`Requisition ${variables.status}`);
    },
    onError: (error: Error) => {
      toast.error(`Failed to process requisition: ${error.message}`);
    },
  });
}
