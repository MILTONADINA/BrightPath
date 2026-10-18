/**
 * React Query Hooks for Guardian Management - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as guardiansApi from '@/lib/api/guardians';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { Guardian, StudentGuardian, CreateGuardianInput, LinkGuardianInput } from '@/lib/api/guardians';

// Queries
export function useGuardians(organizationId?: string) { return useQuery({ queryKey: ['guardians', organizationId], queryFn: () => guardiansApi.fetchGuardians(organizationId) }); }
export function useGuardian(id: string) { return useQuery({ queryKey: ['guardians', id], queryFn: () => guardiansApi.fetchGuardianById(id), enabled: !!id }); }
export function useGuardiansByStudent(studentId: string) { return useQuery({ queryKey: ['guardians', 'student', studentId], queryFn: () => guardiansApi.fetchGuardiansByStudent(studentId), enabled: !!studentId }); }

// Mutations
export function useCreateGuardian() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (guardian: guardiansApi.CreateGuardianInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "guardians");
      const result = await guardiansApi.createGuardian(guardian);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "guardian.created", entityType: "guardian", entityId: result?.id, details: { firstName: guardian.first_name, lastName: guardian.last_name } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['guardians'] }); toast.success('Guardian created successfully'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create guardian'); },
  });
}

export function useUpdateGuardian() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<guardiansApi.CreateGuardianInput> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "guardians", id);
      const result = await guardiansApi.updateGuardian(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "guardian.updated", entityType: "guardian", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['guardians'] }); toast.success('Guardian updated successfully'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update guardian'); },
  });
}

export function useDeleteGuardian() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "guardians", id);
      const result = await guardiansApi.deleteGuardian(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "guardian.deleted", entityType: "guardian", entityId: id, details: { deleted: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['guardians'] }); toast.success('Guardian deleted successfully'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to delete guardian'); },
  });
}

export function useLinkGuardianToStudent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (link: guardiansApi.LinkGuardianInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "student_guardians");
      const result = await guardiansApi.linkGuardianToStudent(link);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "guardian.linked", entityType: "student_guardian", details: { guardianId: link.guardian_id, studentId: link.student_id } });
      return result;
    },
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['guardians'] }), queryClient.invalidateQueries({ queryKey: ['students'] })]); toast.success('Guardian linked to student successfully'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to link guardian'); },
  });
}

export function useUnlinkGuardianFromStudent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ studentId, guardianId }: { studentId: string; guardianId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "student_guardians");
      const result = await guardiansApi.unlinkGuardianFromStudent(studentId, guardianId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "guardian.unlinked", entityType: "student_guardian", details: { guardianId, studentId } });
      return result;
    },
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['guardians'] }), queryClient.invalidateQueries({ queryKey: ['students'] })]); toast.success('Guardian unlinked from student'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to unlink guardian'); },
  });
}
