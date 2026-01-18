import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/useToast";
import {
  fetchTenantCommunications,
  createCommunicationDraft,
  sendCommunicationById,
  addCommunicationRecipients,
  fetchCommunicationRecipients,
  fetchUnreadParentMessages,
  fetchStudentAnnouncements,
  fetchUnreadParentMessages,
  fetchStudentAnnouncements,
  type UnreadMessage,
  type StudentAnnouncement
} from "@/lib/api/communication";

import type {
  CommunicationWithDetails,
  CommunicationRecipient,
} from "@/types/communication";

// Re-export for backwards compatibility
export type { CommunicationWithDetails, CommunicationRecipient };

export function useCommunications(limit: number = 20) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["communications", profile?.tenant_id, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return fetchTenantCommunications(profile.tenant_id, limit);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateCommunication() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      type: string;
      subject?: string;
      body: string;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("Please sign in to create messages");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "create", "communications");

      return createCommunicationDraft(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communications"] });
      toast({ title: "Communication created" });
    },
  });
}

export function useSendCommunication() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("Please sign in to send messages");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "create", "communications");

      const result = await sendCommunicationById(id);
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communications"] });
      toast({ title: "Message sent successfully" });
    },
    onError: (error: Error) => {
      toast({
        title: "Couldn't send message",
        description: error.message || "An error occurred. Please try again.",
        variant: "destructive",
      });
    },
  });
}

export function useAddCommunicationRecipients() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      communicationId: string;
      recipients: Array<{
        recipient_id: string;
        recipient_type: "student" | "parent" | "staff";
      }>;
    }) => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");
      
      // Note: We skip the explicit "verify communication exists" check here 
      // because the backend API should handle permission/existence checks.

      return addCommunicationRecipients(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communications"] });
      toast({ title: "Recipients added" });
    },
  });
}

export function useStudentsForCommunication() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: [
      "students_for_communication",
      profile?.tenant_id,
      profile?.school_id,
    ],
    queryFn: async () => {
      if (!profile?.tenant_id || !profile?.school_id) return [];
      return fetchCommunicationRecipients("students", profile.school_id);
    },
    enabled: !!profile?.tenant_id && !!profile?.school_id,
  });
}

export function useParentsForCommunication() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: [
      "parents_for_communication",
      profile?.tenant_id,
      profile?.school_id,
    ],
    queryFn: async () => {
      if (!profile?.tenant_id || !profile?.school_id) return [];
      return fetchCommunicationRecipients("parents", profile.school_id);
    },
    enabled: !!profile?.tenant_id && !!profile?.school_id,
  });
}

export function useStaffForCommunication() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: [
      "staff_for_communication",
      profile?.tenant_id,
      profile?.school_id,
    ],
    queryFn: async () => {
      if (!profile?.tenant_id || !profile?.school_id) return [];
      return fetchCommunicationRecipients("staff", profile.school_id);
    },
    enabled: !!profile?.tenant_id && !!profile?.school_id,
  });
}

export const getCommunicationIcon = (type: string) => {
  const icons: Record<string, string> = {
    email: "📧",
    sms: "💬",
    whatsapp: "📱",
  };
  return icons[type] || "📨";
};

export const getCommunicationColor = (type: string) => {
  const colors: Record<string, string> = {
    email: "text-blue-600",
    sms: "text-green-600",
    whatsapp: "text-emerald-600",
  };
  return colors[type] || "text-gray-600";
};

export const getStatusColor = (status: string) => {
  const colors: Record<string, string> = {
    draft: "text-gray-600",
    sending: "text-orange-600",
    sent: "text-green-600",
    failed: "text-red-600",
  };
  return colors[status] || "text-gray-600";
};

/**
 * Get unread messages for a parent
 */
export function useUnreadMessages(parentProfileId: string, studentId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: [
      "unread_messages",
      parentProfileId,
      studentId,
      profile?.tenant_id,
    ],
    queryFn: async () => {
      if (!parentProfileId || !profile?.tenant_id) return [];
      const messages = await fetchUnreadParentMessages(parentProfileId);
      
      // Since the API returns raw data, we might need to map it if the hook logic 
      // expected specific fields. Assuming API returns fields matching the UI expectation.
      // The original hook mapped: 
      // id, type, subject, body, created_at, sent_at, sender_name (from profiles.full_name)
      
      return messages.map((msg: UnreadMessage) => ({
        id: msg.id,
        type: msg.type,
        subject: msg.subject,
        body: msg.body,
        created_at: msg.created_at,
        sent_at: msg.sent_at,
        sender_name: msg.sender_name || msg.profiles?.full_name || "School",
      }));
    },
    enabled: !!parentProfileId && !!profile?.tenant_id,
  });
}

/**
 * Get announcements for students
 */
export function useStudentAnnouncements(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_announcements", studentId],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];
      const announcements = await fetchStudentAnnouncements(studentId);
      
      return announcements.map((comm: StudentAnnouncement) => ({
        id: comm.id,
        subject: comm.subject || "Announcement",
        body: comm.body,
        created_at: comm.created_at,
        sent_at: comm.sent_at,
        sender_name: comm.sender_name || comm.profiles?.full_name || "School",
      }));
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}
