/**
 * React Query Hooks for Communication - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { sendMessage, fetchInbox, fetchSentMessages, fetchMessageStats, markMessageRead, deleteMessage, createAnnouncement, fetchAnnouncements, updateAnnouncement, deleteAnnouncement, fetchNotifications, markNotificationRead, markAllNotificationsRead, getUnreadNotificationCount, type SendMessageInput, type CreateAnnouncementInput } from '@/lib/api/communication';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

type AnnouncementParams = { targetAudience?: string[]; isPublished?: boolean; limit?: number };

export const communicationKeys = {
  all: ['communication'] as const,
  inbox: (userId: string) => [...communicationKeys.all, 'inbox', userId] as const,
  sent: (userId: string) => [...communicationKeys.all, 'sent', userId] as const,
  announcements: (params?: AnnouncementParams) => [...communicationKeys.all, 'announcements', params] as const,
  notifications: (userId: string) => [...communicationKeys.all, 'notifications', userId] as const,
  unreadCount: (userId: string) => [...communicationKeys.all, 'unread', userId] as const,
  messageStats: (userId: string) => [...communicationKeys.all, 'message-stats', userId] as const,
};

// Queries
export function useInbox(limit = 50) { const { user } = useAuth(); return useQuery({ queryKey: communicationKeys.inbox(user?.id || ''), queryFn: () => fetchInbox(user?.id || '', limit), enabled: !!user?.id }); }
export function useSentMessages(limit = 50) { const { user } = useAuth(); return useQuery({ queryKey: communicationKeys.sent(user?.id || ''), queryFn: () => fetchSentMessages(user?.id || '', limit), enabled: !!user?.id }); }
export function useAnnouncements(params?: AnnouncementParams) { return useQuery({ queryKey: communicationKeys.announcements(params), queryFn: () => fetchAnnouncements(params) }); }
export function useNotifications(limit = 50) { const { user } = useAuth(); return useQuery({ queryKey: communicationKeys.notifications(user?.id || ''), queryFn: () => fetchNotifications(user?.id || '', limit), enabled: !!user?.id, refetchInterval: 30000 }); }
export function useUnreadNotificationCount() { const { user } = useAuth(); return useQuery({ queryKey: communicationKeys.unreadCount(user?.id || ''), queryFn: () => getUnreadNotificationCount(user?.id || ''), enabled: !!user?.id, refetchInterval: 30000 }); }
export function useMessageStats() { const { user } = useAuth(); return useQuery({ queryKey: communicationKeys.messageStats(user?.id || ''), queryFn: fetchMessageStats, enabled: !!user?.id, refetchInterval: 30000 }); }

// Mutations
export function useSendMessage() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (input: SendMessageInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "messages");
      const result = await sendMessage(input, user?.id || '');
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "message.sent", entityType: "message", entityId: result?.id, details: { recipientCount: input.recipient_ids?.length || 0 } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: communicationKeys.sent(user?.id || '') }); },
  });
}

export function useMarkMessageRead() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (messageId: string) => {
      if (!profile?.id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "messages", messageId);
      return markMessageRead(messageId);
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: communicationKeys.inbox(user?.id || '') }); },
  });
}

export function useDeleteMessage() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (messageId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "messages", messageId);
      const result = await deleteMessage(messageId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "message.deleted", entityType: "message", entityId: messageId, details: { deleted: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: communicationKeys.inbox(user?.id || '') }); },
  });
}

export function useCreateAnnouncement() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (input: CreateAnnouncementInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "announcements");
      const result = await createAnnouncement(input, user?.id || '');
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "announcement.created", entityType: "announcement", entityId: result?.id, details: { title: input.title } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: communicationKeys.all }); },
  });
}

export function useUpdateAnnouncement() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<CreateAnnouncementInput> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "announcements", id);
      const result = await updateAnnouncement(id, data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "announcement.updated", entityType: "announcement", entityId: id, details: { updates: Object.keys(data) } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: communicationKeys.all }); },
  });
}

export function useDeleteAnnouncement() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "announcements", id);
      const result = await deleteAnnouncement(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "announcement.deleted", entityType: "announcement", entityId: id, details: { deleted: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: communicationKeys.all }); },
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async (notificationId: string) => {
      if (!profile?.id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "notifications", notificationId);
      return markNotificationRead(notificationId);
    },
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: communicationKeys.notifications(user?.id || '') }), queryClient.invalidateQueries({ queryKey: communicationKeys.unreadCount(user?.id || '') })]); },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  return useMutation({
    mutationFn: async () => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "notifications");
      const result = await markAllNotificationsRead(user?.id || '');
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "notifications.marked_all_read", entityType: "notification", details: { all: true } });
      return result;
    },
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: communicationKeys.notifications(user?.id || '') }), queryClient.invalidateQueries({ queryKey: communicationKeys.unreadCount(user?.id || '') })]); },
  });
}
