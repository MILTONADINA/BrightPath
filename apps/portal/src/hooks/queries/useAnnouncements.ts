/**
 * React Query Hooks for Announcements - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import * as announcementsApi from '@/lib/api/announcements';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { Announcement, CreateAnnouncementInput } from '@/lib/api/announcements';

// Queries
export function useAnnouncements(filters?: { type?: announcementsApi.Announcement['category']; target_audience?: announcementsApi.Announcement['target_audience']; classId?: string; page?: number; limit?: number }) { return useQuery({ queryKey: ['announcements', filters], queryFn: () => announcementsApi.fetchAnnouncements(filters) }); }
export function useAnnouncement(id: string) { return useQuery({ queryKey: ['announcements', id], queryFn: () => announcementsApi.fetchAnnouncementById(id), enabled: !!id }); }
export function useActiveAnnouncements() { return useQuery({ queryKey: ['announcements', 'active'], queryFn: announcementsApi.getActiveAnnouncements }); }

// Mutations
export function useCreateAnnouncement() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (input: announcementsApi.CreateAnnouncementInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "announcements");
      const result = await announcementsApi.createAnnouncement(input, profile.id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "announcement.created", entityType: "announcement", entityId: result?.id, details: { title: input.title } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['announcements'] }); toast.success('Announcement created'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create announcement'); },
  });
}

export function useUpdateAnnouncement() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<announcementsApi.CreateAnnouncementInput> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "announcements", id);
      const result = await announcementsApi.updateAnnouncement(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "announcement.updated", entityType: "announcement", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['announcements'] }); toast.success('Announcement updated'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update announcement'); },
  });
}

export function useDeleteAnnouncement() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "announcements", id);
      const result = await announcementsApi.deleteAnnouncement(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "announcement.deleted", entityType: "announcement", entityId: id, details: { deleted: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['announcements'] }); toast.success('Announcement deleted'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to delete announcement'); },
  });
}

export function usePublishAnnouncement() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "announcements", id);
      const result = await announcementsApi.publishAnnouncement(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "announcement.published", entityType: "announcement", entityId: id, details: { published: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['announcements'] }); toast.success('Announcement published'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to publish'); },
  });
}

export function useUnpublishAnnouncement() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "announcements", id);
      const result = await announcementsApi.unpublishAnnouncement(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "announcement.unpublished", entityType: "announcement", entityId: id, details: { unpublished: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['announcements'] }); toast.success('Announcement unpublished'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to unpublish'); },
  });
}

export function usePinAnnouncement() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, isPinned }: { id: string; isPinned: boolean }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "announcements", id);
      const result = await announcementsApi.pinAnnouncement(id, isPinned);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "announcement.pinned", entityType: "announcement", entityId: id, details: { isPinned } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['announcements'] }); toast.success('Announcement updated'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update'); },
  });
}
