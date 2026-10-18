/**
 * Messages Hooks
 *
 * React Query hooks for messaging operations
 */

import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import {
  fetchMessages,
  fetchMessageById,
  sendMessage as sendMessageAPI,
  markAsRead,
  archiveMessage,
  deleteMessage,
  getUnreadCount,
  type Message,
  type MessageDetail,
  type SendMessageInput,
} from '@/lib/api/messages';

// Re-export useFeatureConfigurationPrompt for backwards compatibility
export { useFeatureConfigurationPrompt } from '@/hooks/useFeatureConfigurationPrompt';

// Query keys
const MESSAGES_KEY = 'messages';
const MESSAGE_KEY = 'message';
const UNREAD_COUNT_KEY = 'unread-count';

/**
 * Fetch a single message by ID
 * Uses API layer for proper service separation
 */
export function useMessage(messageId: string | undefined) {
  return useQuery<MessageDetail | null>({
    queryKey: [MESSAGE_KEY, messageId],
    queryFn: () => fetchMessageById(messageId!),
    enabled: !!messageId,
    staleTime: 1000 * 60 * 5,
  });
}

interface UseMessagesOptions {
  type?: 'inbox' | 'sent' | 'archived';
  // Server-side subject/body search within the selected mailbox.
  search?: string;
  limit?: number;
}

/**
 * Fetch messages hook
 */
export function useMessages(options: UseMessagesOptions = {}) {
  const { profile } = useAuth();
  const userId = profile?.id;
  const queryClient = useQueryClient();
  const folder = options.type ?? 'inbox';
  const limit = options.limit ?? 25;
  const search = options.search?.trim() ?? '';
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [folder, limit, search]);

  const messagesQuery = useQuery({
    queryKey: [MESSAGES_KEY, userId, folder, page, limit, search],
    queryFn: () => fetchMessages(userId!, folder, page, limit, search),
    enabled: !!userId,
    staleTime: 1000 * 60 * 5,
  });
  const meta = messagesQuery.data?.meta ?? {
    total: 0,
    page,
    limit,
    hasMore: false,
  };

  const sendMutation = useMutation({
    mutationFn: async (input: SendMessageInput) => {
        if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
        await requirePermission(profile.id, "create", "message");
        const result = await sendMessageAPI(input, userId!);

        await logAuditEvent({
            userId: profile.id,
            tenantId: profile.tenant_id,
            action: "message.sent",
            entityType: "message",
            entityId: result?.id,
            details: { recipientId: input.recipient_id ?? input.recipients?.[0], subject: input.subject }
        });
        return result;
    },
    onSuccess: () => {
      toast.success("Message sent");
      return queryClient.invalidateQueries({ queryKey: [MESSAGES_KEY] });
    },
    onError: (error) => toast.error(`Failed to send message: ${error.message}`),
  });

  // R19-09: MessagesTable destructures `deleteMessage` from this hook. Wire it
  // to the real DELETE /communication/messages/:id route (tenant + sender
  // scoped server-side) with cache invalidation — mirrors useDeleteMessage.
  const deleteMutation = useMutation({
    mutationFn: (messageId: string) => deleteMessage(messageId),
    onSuccess: () => {
      toast.success("Message deleted");
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: [MESSAGES_KEY] }),
        queryClient.invalidateQueries({ queryKey: [UNREAD_COUNT_KEY] }),
      ]);
    },
    onError: (error) => toast.error(`Failed to delete: ${error.message}`),
  });

  return {
    messages: messagesQuery.data?.data ?? [],
    isLoading: messagesQuery.isLoading,
    error: messagesQuery.error,
    refetch: messagesQuery.refetch,
    page: meta.page,
    total: meta.total,
    hasMore: meta.hasMore,
    nextPage: () => {
      if (meta.hasMore) setPage((current) => current + 1);
    },
    previousPage: () => setPage((current) => Math.max(1, current - 1)),
    sendMessage: sendMutation.mutateAsync,
    isSending: sendMutation.isPending,
    deleteMessage: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
}

/**
 * Get unread message count
 */
export function useUnreadMessageCount() {
  const { profile } = useAuth();
  const userId = profile?.id;

  return useQuery({
    queryKey: [UNREAD_COUNT_KEY, userId],
    queryFn: () => getUnreadCount(userId!),
    enabled: !!userId,
    staleTime: 1000 * 60, // 1 min
  });
}

/**
 * Mark message as read mutation
 */
export function useMarkMessageAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (messageId: string) => markAsRead(messageId),
    onSuccess: () => {
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: [MESSAGES_KEY] }),
        queryClient.invalidateQueries({ queryKey: [UNREAD_COUNT_KEY] }),
      ]);
    },
    onError: (error) => toast.error(`Failed to mark read: ${error.message}`),
  });
}

/**
 * Archive message mutation
 */
export function useArchiveMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (messageId: string) => archiveMessage(messageId),
    onSuccess: () => {
      return queryClient.invalidateQueries({ queryKey: [MESSAGES_KEY] });
    },
  });
}

/**
 * Delete message mutation
 */
export function useDeleteMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (messageId: string) => deleteMessage(messageId),
    onSuccess: () => {
      toast.success("Message deleted");
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: [MESSAGES_KEY] }),
        queryClient.invalidateQueries({ queryKey: [UNREAD_COUNT_KEY] }),
      ]);
    },
    onError: (error) => toast.error(`Failed to delete: ${error.message}`),
  });
}

// Re-export types
export type { Message, SendMessageInput };
