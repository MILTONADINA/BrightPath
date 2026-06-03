/**
 * React Query Hooks for Subject Catalog - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as subjectsApi from '@/lib/api/subjects';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { Subject, CreateSubjectInput } from '@/lib/api/subjects';

export function useSubjects() {
  const { profile } = useAuth();
  return useQuery({ queryKey: ['subjects', profile?.tenant_id], queryFn: async () => { if (!profile?.tenant_id) return []; return subjectsApi.fetchActiveSubjects(profile.tenant_id); }, enabled: !!profile?.tenant_id });
}

export function useSubjectCategories() {
  const { profile } = useAuth();
  return useQuery({ queryKey: ['subject-categories', profile?.tenant_id], queryFn: async () => { if (!profile?.tenant_id) return []; return subjectsApi.fetchSubjectCategories(profile.tenant_id); }, enabled: !!profile?.tenant_id });
}

export function useCreateSubject() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (input: subjectsApi.CreateSubjectInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "subjects");
      const result = await subjectsApi.createSubjectSimple({ ...input, tenant_id: profile.tenant_id });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "subject.created", entityType: "subject", entityId: result?.id, details: { name: input.name } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['subjects'] }); toast.success('Subject created'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create subject'); },
  });
}

export function useUpdateSubject() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<subjectsApi.CreateSubjectInput> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "subjects", id);
      const result = await subjectsApi.updateSubjectSimple(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "subject.updated", entityType: "subject", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['subjects'] }); toast.success('Subject updated'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update'); },
  });
}

export function useDeleteSubject() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "subjects", id);
      const result = await subjectsApi.softDeleteSubject(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "subject.deleted", entityType: "subject", entityId: id, details: { deleted: true } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['subjects'] }); toast.success('Subject deleted'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to delete'); },
  });
}
