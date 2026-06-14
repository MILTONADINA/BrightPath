/**
 * Messages Hooks
 * 
 * React Query hooks for messaging operations
 */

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
  return useQuery<Message | null>({
    queryKey: [MESSAGE_KEY, messageId],
    queryFn: () => fetchMessageById(messageId!),
    enabled: !!messageId,
    staleTime: 1000 * 60 * 5,
  });
}

interface UseMessagesOptions {
  type?: 'inbox' | 'sent' | 'archived';
  // Accepted for the MessagesTable call signature. Server-side message search
  // is not yet wired (the /messages list endpoint takes only `folder`), so this
  // is currently a no-op filter rather than a silently-dropped excess property.
  search?: string;
}

/**
 * Fetch messages hook
 */
export function useMessages(options: UseMessagesOptions = {}) {
  const { profile } = useAuth();
  const userId = profile?.id;
  const queryClient = useQueryClient();
  const folder = options.type ?? 'inbox';
  
  const messagesQuery = useQuery({
    queryKey: [MESSAGES_KEY, userId, folder],
    queryFn: () => fetchMessages(userId!, folder),
    enabled: !!userId,
    staleTime: 1000 * 60 * 5,
  });
  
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
      queryClient.invalidateQueries({ queryKey: [MESSAGES_KEY] });
      toast.success("Message sent");
    },
    onError: (error) => toast.error(`Failed to send message: ${error.message}`),
  });

  // R19-09: MessagesTable destructures `deleteMessage` from this hook. Wire it
  // to the real DELETE /communication/messages/:id route (tenant + sender
  // scoped server-side) with cache invalidation — mirrors useDeleteMessage.
  const deleteMutation = useMutation({
    mutationFn: (messageId: string) => deleteMessage(messageId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [MESSAGES_KEY] });
      queryClient.invalidateQueries({ queryKey: [UNREAD_COUNT_KEY] });
      toast.success("Message deleted");
    },
    onError: (error) => toast.error(`Failed to delete: ${error.message}`),
  });

  return {
    messages: messagesQuery.data ?? [],
    isLoading: messagesQuery.isLoading,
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
      queryClient.invalidateQueries({ queryKey: [MESSAGES_KEY] });
      queryClient.invalidateQueries({ queryKey: [UNREAD_COUNT_KEY] });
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
      queryClient.invalidateQueries({ queryKey: [MESSAGES_KEY] });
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
      queryClient.invalidateQueries({ queryKey: [MESSAGES_KEY] });
      queryClient.invalidateQueries({ queryKey: [UNREAD_COUNT_KEY] });
      toast.success("Message deleted");
    },
    onError: (error) => toast.error(`Failed to delete: ${error.message}`),
  });
}

// Re-export types
export type { Message, SendMessageInput };
