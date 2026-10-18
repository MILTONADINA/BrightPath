import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  deleteDocument,
  fetchDocumentById,
  fetchDocuments,
  getDocumentAccessLogs,
  updateDocument,
  uploadDocument,
  type DocumentListParams,
  type UpdateDocumentInput,
  type UploadDocumentInput,
} from '@/lib/api/documents';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export const documentKeys = {
  all: ['documents'] as const,
  lists: () => [...documentKeys.all, 'list'] as const,
  list: (params: DocumentListParams) => [...documentKeys.lists(), params] as const,
  details: () => [...documentKeys.all, 'detail'] as const,
  detail: (id: string) => [...documentKeys.details(), id] as const,
  accessLogs: (id: string) => [...documentKeys.all, 'logs', id] as const,
};

export function useDocuments(params: DocumentListParams = {}) {
  return useQuery({ queryKey: documentKeys.list(params), queryFn: () => fetchDocuments(params) });
}

export function useDocument(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: documentKeys.detail(id!),
    queryFn: () => fetchDocumentById(id!),
    enabled: !!id && enabled,
  });
}

export function useDocumentAccessLogs(documentId: string) {
  return useQuery({
    queryKey: documentKeys.accessLogs(documentId),
    queryFn: () => getDocumentAccessLogs(documentId),
    enabled: !!documentId,
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (input: UploadDocumentInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
      await requirePermission(profile.id, 'create', 'documents');
      const result = await uploadDocument(input, user?.id || '');
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'document.uploaded',
        entityType: 'document',
        entityId: result?.id,
        details: { fileName: input.file.name },
      });
      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: documentKeys.lists() });
    },
  });
}

export function useUpdateDocument() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateDocumentInput }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
      await requirePermission(profile.id, 'update', 'documents', id);
      const result = await updateDocument(id, data);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'document.updated',
        entityType: 'document',
        entityId: id,
        details: { updates: Object.keys(data) },
      });
      return result;
    },
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: documentKeys.detail(variables.id) }),
        queryClient.invalidateQueries({ queryKey: documentKeys.lists() }),
      ]);
    },
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');
      await requirePermission(profile.id, 'delete', 'documents', id);
      const result = await deleteDocument(id, user?.id || '');
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'document.deleted',
        entityType: 'document',
        entityId: id,
        details: { deleted: true },
      });
      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: documentKeys.all });
    },
  });
}
