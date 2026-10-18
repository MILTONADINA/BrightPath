/**
 * Parent-Teacher Messaging Hooks
 */

import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as conversationsApi from '@/lib/api/conversations';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

// Re-export types from API
export type {
  ParentTeacherConversation as Conversation,
  PTConversationMessage as ConversationMessage,
} from '@/lib/api/conversations';

export interface CreateConversationInput {
  teacher_id: string;
  student_id?: string;
  subject_id?: string;
  subject_line?: string;
  initial_message: string;
  client_message_id: string;
}

// Conversation Hooks

export function useConversations(status?: 'open' | 'closed' | 'archived') {
  const { profile } = useAuth();
  const query = useInfiniteQuery({
    queryKey: ['conversations', profile?.id, status],
    queryFn: async ({ pageParam }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('No user context');
      return conversationsApi.fetchParentTeacherConversationPage(profile.id, status, pageParam);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasMore ? (lastPage.meta.nextCursor ?? undefined) : undefined,
    enabled: !!profile?.id,
  });
  return {
    ...query,
    data: query.data?.pages.flatMap((page) => page.data),
  };
}

export function useConversation(conversationId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['conversation', conversationId],
    queryFn: async () => {
      if (!conversationId) throw new Error('Conversation ID required');
      return conversationsApi.fetchPTConversation(conversationId, profile?.id);
    },
    enabled: !!conversationId && !!profile?.id,
  });
}

export function useConversationMessages(conversationId?: string) {
  const { profile } = useAuth();
  const query = useInfiniteQuery({
    queryKey: ['conversation-messages', conversationId],
    queryFn: async ({ pageParam }) => {
      if (!conversationId) throw new Error('Conversation ID required');
      return conversationsApi.fetchConversationMessagePage(conversationId, pageParam);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? (lastPage.nextCursor ?? undefined) : undefined,
    enabled: !!conversationId && !!profile?.id,
  });
  const newestFirst = query.data?.pages.flatMap((page) => page.data) ?? [];
  return { ...query, data: [...newestFirst].reverse() };
}

export function useCreateConversation() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateConversationInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

      await requirePermission(profile.id, 'create', 'conversations');

      const conversation = await conversationsApi.startPTConversation(
        profile.tenant_id,
        profile.id,
        input.teacher_id,
        input.initial_message,
        input.client_message_id,
        input.student_id,
        input.subject_id,
        input.subject_line,
      );

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'conversation.created',
        entityType: 'conversation',
        entityId: conversation.id,
        details: { teacherId: input.teacher_id },
      });

      return conversation;
    },
    onSuccess: () => {
      toast.success('Conversation started');
      return queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to start conversation: ${error.message}`);
    },
  });
}

export function useSendMessage() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      conversationId,
      message,
      attachments = [],
    }: {
      conversationId: string;
      message: string;
      attachments?: { name: string; url: string; type: string }[];
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

      await requirePermission(profile.id, 'create', 'conversation_messages');

      const result = await conversationsApi.sendPTMessage(
        profile.tenant_id,
        conversationId,
        profile.id,
        message,
        attachments
      );

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'message.sent',
        entityType: 'conversation_message',
        entityId: result?.id,
        details: { conversationId },
      });

      return result;
    },
    onSuccess: (_, { conversationId }) => {
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['conversation-messages', conversationId] }),
        queryClient.invalidateQueries({ queryKey: ['conversations'] }),
      ]);
    },
    onError: (error: Error) => {
      toast.error(`Failed to send message: ${error.message}`);
    },
  });
}

export function useMarkMessagesRead() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (conversationId: string) => {
      if (!profile?.id) throw new Error('No user context');

      await requirePermission(profile.id, 'update', 'conversation_messages');

      return conversationsApi.markPTMessagesRead(conversationId, profile.id);
    },
    onSuccess: (_, conversationId) => {
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['conversation-messages', conversationId] }),
        queryClient.invalidateQueries({ queryKey: ['conversations'] }),
      ]);
    },
  });
}

export function useCloseConversation() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (conversationId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

      await requirePermission(profile.id, 'update', 'conversations', conversationId);

      const result = await conversationsApi.closePTConversation(conversationId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'conversation.closed',
        entityType: 'conversation',
        entityId: conversationId,
        details: { closed: true },
      });

      return result;
    },
    onSuccess: () => {
      toast.success('Conversation closed');
      return queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to close conversation: ${error.message}`);
    },
  });
}

export function useAvailableTeachers(studentId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['available-teachers', studentId],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error('No tenant context');
      return conversationsApi.fetchAvailableTeachersForParent(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useUnreadMessageCount() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['unread-message-count', profile?.id],
    queryFn: async () => {
      if (!profile?.id || !profile?.tenant_id) throw new Error('No user context');
      return conversationsApi.fetchPTUnreadMessageCount(profile.tenant_id, profile.id);
    },
    enabled: !!profile?.id,
    refetchInterval: 30000,
  });
}
