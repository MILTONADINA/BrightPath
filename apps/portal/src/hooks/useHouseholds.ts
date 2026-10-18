/**
 * Households Hook - with authorization
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { Household } from "@/lib/api/financial";

export function useHouseholds() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: households, isLoading, error } = useQuery({
    queryKey: ["households", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) return []; return financialApi.fetchHouseholds(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
  });

  const createMutation = useMutation({
    mutationFn: async (householdData: Omit<financialApi.Household, 'id' | 'created_at' | 'tenant_id'>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "households");
      const result = await financialApi.createHousehold(householdData, profile.tenant_id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "household.created", entityType: "household", entityId: result?.id, details: { name: householdData.name } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["households"] }); toast({ title: "Household created", description: "You can now link students to this household." }); },
    onError: (error: unknown) => { toast({ title: "Failed to create household", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" }); },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<financialApi.Household> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "households", id);
      const result = await financialApi.updateHousehold(id, updates);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "household.updated", entityType: "household", entityId: id, details: { updates: Object.keys(updates) } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["households"] }); toast({ title: "Household updated" }); },
    onError: (error: unknown) => { toast({ title: "Failed to update household", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" }); },
  });

  const linkStudentMutation = useMutation({
    mutationFn: async ({ studentId, householdId }: { studentId: string; householdId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "households", householdId);
      const result = await financialApi.linkStudentToHousehold(householdId, studentId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "household.student_linked", entityType: "household", entityId: householdId, details: { studentId } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["students"] }); toast({ title: "Student linked to household" }); },
    onError: (error: unknown) => { toast({ title: "Failed to link student", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" }); },
  });

  return {
    households: households || [], isLoading, error,
    createHousehold: createMutation.mutate, updateHousehold: updateMutation.mutate, linkStudent: linkStudentMutation.mutate,
    isCreating: createMutation.isPending, isUpdating: updateMutation.isPending, isLinking: linkStudentMutation.isPending,
  };
}
