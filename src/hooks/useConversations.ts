/**
 * Parent-Teacher Messaging Hooks
 *
 * Provides threaded conversation system between parents and teachers.
 * Part of Phase 3.5 Parent Portal Enhancements.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// ============================================
// Types
// ============================================

export interface Conversation {
  id: string;
  tenant_id: string;
  parent_id: string;
  teacher_id: string;
  student_id?: string;
  subject_id?: string;
  subject_line?: string;
  status: "open" | "closed" | "archived";
  last_message_at: string;
  created_at: string;
  // Joined data
  parent?: { id: string; first_name: string; last_name: string };
  teacher?: { id: string; first_name: string; last_name: string };
  student?: { id: string; first_name: string; last_name: string };
  subject?: { id: string; name: string };
  unread_count?: number;
  last_message?: ConversationMessage;
}

export interface ConversationMessage {
  id: string;
  tenant_id: string;
  conversation_id: string;
  sender_id: string;
  message: string;
  attachments: { name: string; url: string; type: string }[];
  is_read: boolean;
  read_at?: string;
  created_at: string;
  // Joined data
  sender?: { id: string; first_name: string; last_name: string; role: string };
}

export interface CreateConversationInput {
  teacher_id: string;
  student_id?: string;
  subject_id?: string;
  subject_line?: string;
  initial_message: string;
}

// ============================================
// Conversation Hooks
// ============================================

/**
 * Fetch conversations for current user (parent or teacher)
 */
export function useConversations(status?: "open" | "closed" | "archived") {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["conversations", profile?.id, status],
    queryFn: async () => {
      if (!profile?.id || !profile?.tenant_id)
        throw new Error("No user context");

      const isParent = profile.role === "parent";
      const filterColumn = isParent ? "parent_id" : "teacher_id";

      let query = supabase
        .from("parent_teacher_conversations")
        .select(
          `
          *,
          parent:profiles!parent_id(id, first_name, last_name),
          teacher:profiles!teacher_id(id, first_name, last_name),
          student:students(id, first_name, last_name),
          subject:subjects(id, name)
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .eq(filterColumn, profile.id)
        .order("last_message_at", { ascending: false });

      if (status) {
        query = query.eq("status", status);
      }

      const { data, error } = await query;
      if (error) throw error;

      // Get unread counts and last messages for each conversation
      const conversationsWithMeta = await Promise.all(
        (data || []).map(async (conv) => {
          // Get unread count
          const { count } = await supabase
            .from("conversation_messages")
            .select("*", { count: "exact", head: true })
            .eq("conversation_id", conv.id)
            .eq("is_read", false)
            .neq("sender_id", profile.id);

          // Get last message
          const { data: lastMsg } = await supabase
            .from("conversation_messages")
            .select("*")
            .eq("conversation_id", conv.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .single();

          return {
            ...conv,
            unread_count: count || 0,
            last_message: lastMsg,
          } as Conversation;
        })
      );

      return conversationsWithMeta;
    },
    enabled: !!profile?.id,
  });
}

/**
 * Get a single conversation with messages
 */
export function useConversation(conversationId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["conversation", conversationId],
    queryFn: async () => {
      if (!conversationId) throw new Error("Conversation ID required");

      const { data, error } = await supabase
        .from("parent_teacher_conversations")
        .select(
          `
          *,
          parent:profiles!parent_id(id, first_name, last_name),
          teacher:profiles!teacher_id(id, first_name, last_name),
          student:students(id, first_name, last_name),
          subject:subjects(id, name)
        `
        )
        .eq("id", conversationId)
        .single();

      if (error) throw error;
      return data as Conversation;
    },
    enabled: !!conversationId && !!profile?.id,
  });
}

/**
 * Get messages for a conversation
 */
export function useConversationMessages(conversationId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["conversation-messages", conversationId],
    queryFn: async () => {
      if (!conversationId) throw new Error("Conversation ID required");

      const { data, error } = await supabase
        .from("conversation_messages")
        .select(
          `
          *,
          sender:profiles(id, first_name, last_name, role)
        `
        )
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data as ConversationMessage[];
    },
    enabled: !!conversationId && !!profile?.id,
  });
}

/**
 * Start a new conversation (parent initiates)
 */
export function useCreateConversation() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateConversationInput) => {
      if (!profile?.id || !profile?.tenant_id)
        throw new Error("No user context");

      // Create conversation
      const { data: conversation, error: convError } = await supabase
        .from("parent_teacher_conversations")
        .insert({
          tenant_id: profile.tenant_id,
          parent_id: profile.id,
          teacher_id: input.teacher_id,
          student_id: input.student_id,
          subject_id: input.subject_id,
          subject_line: input.subject_line,
        })
        .select()
        .single();

      if (convError) throw convError;

      // Send initial message
      const { error: msgError } = await supabase
        .from("conversation_messages")
        .insert({
          tenant_id: profile.tenant_id,
          conversation_id: conversation.id,
          sender_id: profile.id,
          message: input.initial_message,
        });

      if (msgError) throw msgError;

      return conversation as Conversation;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      toast.success("Conversation started");
    },
    onError: (error: Error) => {
      toast.error(`Failed to start conversation: ${error.message}`);
    },
  });
}

/**
 * Send a message in a conversation
 */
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
      if (!profile?.id || !profile?.tenant_id)
        throw new Error("No user context");

      const { data, error } = await supabase
        .from("conversation_messages")
        .insert({
          tenant_id: profile.tenant_id,
          conversation_id: conversationId,
          sender_id: profile.id,
          message,
          attachments,
        })
        .select()
        .single();

      if (error) throw error;

      // Update conversation last_message_at
      await supabase
        .from("parent_teacher_conversations")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", conversationId);

      return data as ConversationMessage;
    },
    onSuccess: (_, { conversationId }) => {
      queryClient.invalidateQueries({
        queryKey: ["conversation-messages", conversationId],
      });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to send message: ${error.message}`);
    },
  });
}

/**
 * Mark messages as read
 */
export function useMarkMessagesRead() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (conversationId: string) => {
      if (!profile?.id) throw new Error("No user context");

      const { error } = await supabase
        .from("conversation_messages")
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq("conversation_id", conversationId)
        .neq("sender_id", profile.id)
        .eq("is_read", false);

      if (error) throw error;
    },
    onSuccess: (_, conversationId) => {
      queryClient.invalidateQueries({
        queryKey: ["conversation-messages", conversationId],
      });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
  });
}

/**
 * Close a conversation
 */
export function useCloseConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (conversationId: string) => {
      const { error } = await supabase
        .from("parent_teacher_conversations")
        .update({ status: "closed" })
        .eq("id", conversationId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
      toast.success("Conversation closed");
    },
    onError: (error: Error) => {
      toast.error(`Failed to close conversation: ${error.message}`);
    },
  });
}

/**
 * Get teachers available for messaging (for parent)
 */
export function useAvailableTeachers(studentId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["available-teachers", studentId],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");

      // Get teachers who teach the student's class subjects
      // For now, get all teachers in the tenant
      const { data, error } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, email")
        .eq("tenant_id", profile.tenant_id)
        .eq("role", "teacher")
        .eq("status", "active")
        .order("last_name");

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Get unread message count for current user
 */
export function useUnreadMessageCount() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["unread-message-count", profile?.id],
    queryFn: async () => {
      if (!profile?.id || !profile?.tenant_id)
        throw new Error("No user context");

      const isParent = profile.role === "parent";
      const filterColumn = isParent ? "parent_id" : "teacher_id";

      // Get conversation IDs for this user
      const { data: conversations, error: convError } = await supabase
        .from("parent_teacher_conversations")
        .select("id")
        .eq("tenant_id", profile.tenant_id)
        .eq(filterColumn, profile.id)
        .eq("status", "open");

      if (convError) throw convError;

      if (!conversations?.length) return 0;

      const conversationIds = conversations.map((c) => c.id);

      // Count unread messages
      const { count, error } = await supabase
        .from("conversation_messages")
        .select("*", { count: "exact", head: true })
        .in("conversation_id", conversationIds)
        .eq("is_read", false)
        .neq("sender_id", profile.id);

      if (error) throw error;
      return count || 0;
    },
    enabled: !!profile?.id,
    refetchInterval: 30000, // Refetch every 30 seconds
  });
}
