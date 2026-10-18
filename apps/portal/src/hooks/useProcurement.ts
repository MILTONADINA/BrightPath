/**
 * Procurement Hooks
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as procApi from "@/lib/api/procurement";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export type { PurchaseRequisition, PurchaseOrder, Supplier, ProcurementStats, CreateRequisitionInput } from "@/lib/api/procurement";

export function useProcurementStats() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["procurement-stats", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return procApi.fetchProcurementStats(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useRequisitions(limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["purchase-requisitions", profile?.tenant_id, limit],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return procApi.fetchRequisitions(profile.tenant_id, limit); },
    enabled: !!profile?.tenant_id,
    staleTime: 2 * 60 * 1000,
  });
}

export function useCreateRequisition() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: procApi.CreateRequisitionInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "purchase_requisition");
      const organizationId =
        input.organizationId ??
        profile.organization_id ??
        profile.school_id ??
        undefined;
      const result = await procApi.createRequisition(profile.tenant_id, {
        ...input,
        organizationId,
      });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "requisition.created", entityType: "purchase_requisition", entityId: result?.id, details: { title: input.title } });
      return result;
    },
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ["purchase-requisitions"] }), queryClient.invalidateQueries({ queryKey: ["procurement-stats"] })]); toast.success("Requisition submitted"); },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}

export function useUpdateRequisitionStatus() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ reqId, status }: { reqId: string; status: 'approved' | 'rejected' }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "purchase_requisition", reqId);
      const result = await procApi.updateRequisitionStatus(reqId, status);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: `requisition.${status}`, entityType: "purchase_requisition", entityId: reqId });
      return result;
    },
    onSuccess: async (_, vars) => { await Promise.all([queryClient.invalidateQueries({ queryKey: ["purchase-requisitions"] }), queryClient.invalidateQueries({ queryKey: ["procurement-stats"] })]); toast.success(`Requisition ${vars.status}`); },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}

export function usePurchaseOrders(limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["purchase-orders", profile?.tenant_id, limit],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return procApi.fetchPurchaseOrders(profile.tenant_id, limit); },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSuppliers() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["suppliers", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return procApi.fetchSuppliers(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}
