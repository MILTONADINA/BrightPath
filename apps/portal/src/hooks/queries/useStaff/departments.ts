/**
 * Staff - departments
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { fetchDepartments } from '@/lib/api/staff';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export function useDepartments(tenantId?: string, schoolId?: string) {
  const { profile } = useAuth();
  const tId = tenantId ?? profile?.tenant_id;
  const sId = schoolId ?? profile?.school_id;

  return useQuery({
    queryKey: ['departments', tId, sId],
    queryFn: () => fetchDepartments(tId!, sId!),
    enabled: !!tId && !!sId,
    staleTime: 10 * 60 * 1000,
  });
}

export function useCreateDepartment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: { name: string; code?: string; description?: string; type?: "academic" | "administrative"; tags?: string[] }) => {
      if (!profile?.id || !profile?.tenant_id) {
        throw new Error("Not authenticated");
      }

      await requirePermission(profile.id, "create", "departments");

      const { backendApi } = await import('@/lib/backend-api');
      const response = await backendApi.post('/departments', data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "department.created",
        entityType: "department",
        entityId: response.data?.id,
        details: { name: data.name },
      });

      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success("Department created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create department: ${error.message}`);
    },
  });
}

export function useUpdateDepartment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { name?: string; code?: string; description?: string; type?: "academic" | "administrative"; tags?: string[] } }) => {
      if (!profile?.id || !profile?.tenant_id) {
        throw new Error("Not authenticated");
      }

      await requirePermission(profile.id, "update", "departments", id);

      const { backendApi } = await import('@/lib/backend-api');
      const response = await backendApi.patch(`/departments/${id}`, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "department.updated",
        entityType: "department",
        entityId: id,
        details: { updates: Object.keys(data) },
      });

      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success("Department updated successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update department: ${error.message}`);
    },
  });
}
