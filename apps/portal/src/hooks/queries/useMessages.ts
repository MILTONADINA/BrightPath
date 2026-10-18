/**
 * React Query Hooks for Internal Messages - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import * as messagesApi from '@/lib/api/messages';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type {
  Message,
  MessageDetail,
  Conversation,
  SendMessageInput,
} from '@/lib/api/messages';

// Queries
export function useMessages(folder: 'inbox' | 'sent' | 'archived' = 'inbox') {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['messages', folder, profile?.id],
    queryFn: () => messagesApi.fetchMessages(profile?.id || '', folder),
    enabled: !!profile?.id,
  });
}

export function useMessage(id: string) {
  return useQuery({ queryKey: ['messages', id], queryFn: () => messagesApi.fetchMessageById(id), enabled: !!id });
}

export function useMessageThread(parentMessageId: string) {
  return useQuery({ queryKey: ['messages', 'thread', parentMessageId], queryFn: () => messagesApi.fetchMessageThread(parentMessageId), enabled: !!parentMessageId });
}

export function useUnreadCount() {
  const { profile } = useAuth();
  return useQuery({ queryKey: ['messages', 'unread-count', profile?.id], queryFn: () => messagesApi.getUnreadCount(profile?.id || ''), enabled: !!profile?.id, refetchInterval: 30000 });
}

export function useSearchMessages(query: string) {
  const { profile } = useAuth();
  return useQuery({ queryKey: ['messages', 'search', query, profile?.id], queryFn: () => messagesApi.searchMessages(profile?.id || '', query), enabled: !!profile?.id && query.length >= 2 });
}

// Mutations
export function useSendMessage() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (input: messagesApi.SendMessageInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "messages");
      const result = await messagesApi.sendMessage(input, profile.id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "message.sent", entityType: "message", entityId: result?.id, details: { recipientCount: input.recipient_ids?.length || 0 } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['messages'] }); toast.success('Message sent'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to send message'); },
  });
}

export function useMarkAsRead() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (messageId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "messages", messageId);
      return messagesApi.markAsRead(messageId);
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['messages'] }); },
  });
}

export function useMarkAsUnread() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (messageId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "messages", messageId);
      return messagesApi.markAsUnread(messageId);
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['messages'] }); },
  });
}

export function useArchiveMessage() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (messageId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "messages", messageId);
      const result = await messagesApi.archiveMessage(messageId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "message.archived", entityType: "message", entityId: messageId, details: { archived: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['messages'] }); toast.success('Message archived'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to archive message'); },
  });
}

export function useDeleteMessage() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (messageId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "messages", messageId);
      const result = await messagesApi.deleteMessage(messageId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "message.deleted", entityType: "message", entityId: messageId, details: { deleted: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['messages'] }); toast.success('Message deleted'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to delete message'); },
  });
}
