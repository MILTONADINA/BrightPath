/**
 * React Query Hooks for Documents & Alumni - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { uploadDocument, updateDocument, deleteDocument, fetchDocuments, fetchDocumentById, downloadDocument, getDocumentAccessLogs, getDocumentFolders, type UploadDocumentInput, type UpdateDocumentInput, type DocumentListParams } from '@/lib/api/documents';
import { createAlumni, updateAlumni, fetchAlumni, fetchAlumniById, addAlumniEmployment, updateAlumniEmployment, recordAlumniDonation, markThankYouSent, fetchAlumniDonations, getAlumniDonationStats, createAlumniEvent, fetchAlumniEvents, getAlumniStatistics, type CreateAlumniInput, type UpdateAlumniInput } from '@/lib/api/alumni';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

type AlumniListParams = Record<string, string | boolean | undefined>;
type DonationListParams = Record<string, string | boolean | undefined>;
type EventListParams = Record<string, string | boolean | undefined>;
type CreateAlumniEventInput = Omit<Parameters<typeof createAlumniEvent>[0], never>;

export const documentKeys = { all: ['documents'] as const, lists: () => [...documentKeys.all, 'list'] as const, list: (params: DocumentListParams) => [...documentKeys.lists(), params] as const, details: () => [...documentKeys.all, 'detail'] as const, detail: (id: string) => [...documentKeys.details(), id] as const, accessLogs: (id: string) => [...documentKeys.all, 'logs', id] as const, folders: (orgId?: string) => [...documentKeys.all, 'folders', orgId] as const };
export const alumniKeys = { all: ['alumni'] as const, lists: () => [...alumniKeys.all, 'list'] as const, list: (params: AlumniListParams) => [...alumniKeys.lists(), params] as const, details: () => [...alumniKeys.all, 'detail'] as const, detail: (id: string) => [...alumniKeys.details(), id] as const, donations: (params: DonationListParams) => [...alumniKeys.all, 'donations', params] as const, donationStats: (year?: number) => [...alumniKeys.all, 'donation-stats', year] as const, events: (params: EventListParams) => [...alumniKeys.all, 'events', params] as const, stats: () => [...alumniKeys.all, 'stats'] as const };

// Queries
export function useDocuments(params: DocumentListParams = {}) { return useQuery({ queryKey: documentKeys.list(params), queryFn: () => fetchDocuments(params) }); }
export function useDocument(id: string | undefined, enabled = true) { return useQuery({ queryKey: documentKeys.detail(id!), queryFn: () => fetchDocumentById(id!), enabled: !!id && enabled }); }
export function useDocumentAccessLogs(documentId: string) { return useQuery({ queryKey: documentKeys.accessLogs(documentId), queryFn: () => getDocumentAccessLogs(documentId), enabled: !!documentId }); }
export function useDocumentFolders(organizationId?: string) { return useQuery({ queryKey: documentKeys.folders(organizationId), queryFn: () => getDocumentFolders(organizationId) }); }
export function useAlumni(params: AlumniListParams = {}) { return useQuery({ queryKey: alumniKeys.list(params), queryFn: () => fetchAlumni(params) }); }
export function useAlumniMember(id: string | undefined, enabled = true) { return useQuery({ queryKey: alumniKeys.detail(id!), queryFn: () => fetchAlumniById(id!), enabled: !!id && enabled }); }
export function useAlumniDonations(params: DonationListParams = {}) { return useQuery({ queryKey: alumniKeys.donations(params), queryFn: () => fetchAlumniDonations(params) }); }
export function useAlumniDonationStats(year?: number) { return useQuery({ queryKey: alumniKeys.donationStats(year), queryFn: () => getAlumniDonationStats(year) }); }
export function useAlumniEvents(params: EventListParams = {}) { return useQuery({ queryKey: alumniKeys.events(params), queryFn: () => fetchAlumniEvents(params) }); }
export function useAlumniStatistics() { return useQuery({ queryKey: alumniKeys.stats(), queryFn: getAlumniStatistics }); }

// Document Mutations
export function useUploadDocument() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (input: UploadDocumentInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "documents");
      const result = await uploadDocument(input, user?.id || '');
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "document.uploaded", entityType: "document", entityId: result?.id, details: { fileName: input.file_name } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: documentKeys.lists() }); queryClient.invalidateQueries({ queryKey: documentKeys.folders() }); },
  });
}

export function useUpdateDocument() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateDocumentInput }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "documents", id);
      const result = await updateDocument(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "document.updated", entityType: "document", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: (_, variables) => { queryClient.invalidateQueries({ queryKey: documentKeys.detail(variables.id) }); queryClient.invalidateQueries({ queryKey: documentKeys.lists() }); },
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "documents", id);
      const result = await deleteDocument(id, user?.id || '');
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "document.deleted", entityType: "document", entityId: id, details: { deleted: true } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: documentKeys.all }); },
  });
}

// Alumni Mutations
export function useCreateAlumni() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (input: CreateAlumniInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "alumni");
      const result = await createAlumni(input);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "alumni.created", entityType: "alumni", entityId: result?.id, details: { studentId: input.student_id } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: alumniKeys.lists() }); queryClient.invalidateQueries({ queryKey: alumniKeys.stats() }); },
  });
}

export function useUpdateAlumni() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateAlumniInput }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "alumni", id);
      const result = await updateAlumni(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "alumni.updated", entityType: "alumni", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: (_, variables) => { queryClient.invalidateQueries({ queryKey: alumniKeys.detail(variables.id) }); queryClient.invalidateQueries({ queryKey: alumniKeys.lists() }); },
  });
}

export function useAddAlumniEmployment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (employment: Parameters<typeof addAlumniEmployment>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "alumni_employment");
      const result = await addAlumniEmployment(employment);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "alumni_employment.added", entityType: "alumni_employment", entityId: result?.id, details: { alumniId: employment.alumni_id } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: alumniKeys.all }); },
  });
}

export function useRecordAlumniDonation() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (donation: Parameters<typeof recordAlumniDonation>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "alumni_donations");
      const result = await recordAlumniDonation(donation);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "alumni_donation.recorded", entityType: "alumni_donation", entityId: result?.id, details: { alumniId: donation.alumni_id, amount: donation.amount } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: alumniKeys.donations({}) }); queryClient.invalidateQueries({ queryKey: alumniKeys.donationStats() }); },
  });
}

export function useCreateAlumniEvent() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (input: CreateAlumniEventInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "alumni_events");
      const result = await createAlumniEvent(input, user?.id || '');
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "alumni_event.created", entityType: "alumni_event", entityId: result?.id, details: { eventName: input.event_name } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: alumniKeys.events({}) }); },
  });
}
