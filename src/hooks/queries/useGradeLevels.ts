/**
 * React Query Hooks for Grade Levels - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { 
  fetchGradeLevels, 
  createGradeLevel, 
  updateGradeLevel, 
  deleteGradeLevel, 
  type GradeLevel 
} from '@/lib/api/classes';

export type { GradeLevel } from '@/lib/api/classes';

export function useGradeLevels() { 
  return useQuery({ 
    queryKey: ['grade-levels'], 
    queryFn: fetchGradeLevels,
    staleTime: 5 * 60 * 1000,
  }); 
}

export function useCreateGradeLevel() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (input: { name: string; level: number; description?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "grade_levels");
      
      const data = await createGradeLevel(input);
      
      await logAuditEvent({ 
        userId: profile.id, 
        tenantId: profile.tenant_id, 
        action: "grade_level.created", 
        entityType: "grade_level", 
        entityId: data?.id, 
        details: { name: input.name, level: input.level } 
      });
      return data;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['grade-levels'] }); toast.success('Grade level created'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create'); },
  });
}

export function useUpdateGradeLevel() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<GradeLevel> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "grade_levels", id);
      
      const result = await updateGradeLevel(id, data);
      
      await logAuditEvent({ 
        userId: profile.id, 
        tenantId: profile.tenant_id, 
        action: "grade_level.updated", 
        entityType: "grade_level", 
        entityId: id, 
        details: { updates: Object.keys(data) } 
      });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['grade-levels'] }); toast.success('Grade level updated'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update'); },
  });
}

export function useDeleteGradeLevel() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "grade_levels", id);
      
      await deleteGradeLevel(id);
      
      await logAuditEvent({ 
        userId: profile.id, 
        tenantId: profile.tenant_id, 
        action: "grade_level.deleted", 
        entityType: "grade_level", 
        entityId: id, 
        details: { deleted: true } 
      });
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['grade-levels'] }); toast.success('Grade level deleted'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to delete'); },
  });
}

