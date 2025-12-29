import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { backendApi } from "@/lib/backend-api";
import { toast } from "@/hooks/use-toast";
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

      const { data, error } = await supabase
        .from("communications")
        .select(
          `
          id,
          type,
          subject,
          body,
          status,
          sent_at,
          created_at,
          profiles:created_by (
            full_name,
            avatar_url
          ),
          communication_recipients (
            status
          )
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;

      // Interface for recipient objects
      interface CommunicationRecipient {
        status: string;
      }

      interface CommunicationDataItem {
        communication_recipients?: CommunicationRecipient[];
        [key: string]: unknown;
      }

      return (data || []).map((comm: CommunicationDataItem) => ({
        ...comm,
        _count: {
          recipients: comm.communication_recipients?.length || 0,
          sent:
            comm.communication_recipients?.filter(
              (r: CommunicationRecipient) => r.status === "sent"
            ).length || 0,
          failed:
            comm.communication_recipients?.filter(
              (r: CommunicationRecipient) => r.status === "failed"
            ).length || 0,
        },
      })) as CommunicationWithDetails[];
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

      const { data: result, error } = await supabase
        .from("communications")
        .insert({
          tenant_id: profile.tenant_id,
          type: data.type,
          subject: data.subject,
          body: data.body,
          status: "draft",
          created_by: profile.id,
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create communication");
      return result;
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

      const { error } = await supabase
        .from("communications")
        .update({ status: "sending", sent_at: new Date().toISOString() })
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) {
        // Convert technical errors to user-friendly messages
        if (
          error.code === "PGRST301" ||
          error.message?.includes("permission")
        ) {
          throw new Error("You don't have permission to send this message");
        }
        if (
          error.message?.includes("network") ||
          error.message?.includes("fetch")
        ) {
          throw new Error(
            "Couldn't connect to the server. Please check your internet connection and try again."
          );
        }
        throw new Error("Failed to send message. Please try again.");
      }
      return { id };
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

      // Verify the communication belongs to the tenant before adding recipients
      const { data: communication, error: commError } = await supabase
        .from("communications")
        .select("id, tenant_id")
        .eq("id", data.communicationId)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (commError) throw commError;
      if (!communication)
        throw new Error("Communication not found or access denied");

      // Use backend API for communication recipients
      try {
        await backendApi.post('/communication/recipients', {
          communicationId: data.communicationId,
          recipients: data.recipients,
        });
      } catch (error) {
        console.error('Failed to add communication recipients:', error);
        throw error;
      }
      return data;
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

      const { data, error } = await supabase
        .from("students")
        .select(
          `
          id,
          profiles:profiles!students_profile_id_fkey!inner(
            full_name,
            email,
            school_id
          )
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("profiles.school_id", profile.school_id);

      if (error) throw error;
      return data || [];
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

      // Parents are students' guardians - query students with guardian info
      const { data, error } = await supabase
        .from("students")
        .select(
          `
          guardian_name,
          guardian_email,
          guardian_phone,
          profiles:profiles!students_profile_id_fkey!inner(school_id)
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("profiles.school_id", profile.school_id)
        .not("guardian_email", "is", null);

      if (error) throw error;
      return data || [];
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

      const { data, error } = await supabase
        .from("staff")
        .select(
          `
          id,
          profiles:profiles!staff_profile_id_fkey!inner(
            full_name,
            email,
            school_id
          )
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("profiles.school_id", profile.school_id);

      if (error) throw error;
      return data || [];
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

      // Get communications where parent is a recipient and not read
      const { data: recipients, error } = await supabase
        .from("communication_recipients")
        .select(
          `
          id,
          status,
          read_at,
          communications!inner(
            id,
            tenant_id,
            type,
            subject,
            body,
            created_at,
            sent_at,
            profiles:created_by(
              full_name
            )
          )
        `
        )
        .eq("recipient_id", parentProfileId)
        .eq("recipient_type", "parent")
        .eq("communications.tenant_id", profile.tenant_id)
        .is("read_at", null)
        .order("communications.created_at", { ascending: false })
        .limit(50);

      if (error) throw error;

      // If studentId is provided, filter by student-related communications
      // (This would require additional logic to link communications to students)
      return (recipients || []).map((r) => ({
        id: r.communications.id,
        type: r.communications.type,
        subject: r.communications.subject,
        body: r.communications.body,
        created_at: r.communications.created_at,
        sent_at: r.communications.sent_at,
        sender_name: r.communications.profiles?.full_name || "School",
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

      // Get student's class
      const { data: enrollment } = await supabase
        .from("student_enrollments")
        .select("class_id")
        .eq("student_id", studentId)
        .eq("status", "active")
        .maybeSingle();

      if (!enrollment) return [];

      // Get communications sent to the class or all students
      const { data: communications, error } = await supabase
        .from("communications")
        .select(
          `
          id,
          type,
          subject,
          body,
          created_at,
          sent_at,
          profiles:created_by(
            full_name
          ),
          communication_recipients(
            recipient_type,
            recipient_id
          )
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .eq("type", "announcement")
        .eq("status", "sent")
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;

      // Filter to include only announcements relevant to this student
      // (either sent to all students, to the class, or to this specific student)
      type CommunicationRecipient = {
        recipient_type?: string;
        recipient_id?: string;
      };
      return (communications || [])
        .filter((comm) => {
          const recipients = (comm.communication_recipients ||
            []) as CommunicationRecipient[];
          return (
            recipients.some(
              (r: CommunicationRecipient) =>
                r.recipient_type === "student" && r.recipient_id === studentId
            ) || recipients.length === 0
          ); // If no specific recipients, it's a broadcast
        })
        .map((comm) => ({
          id: comm.id,
          subject: comm.subject || "Announcement",
          body: comm.body,
          created_at: comm.created_at,
          sent_at: comm.sent_at,
          sender_name: comm.profiles?.full_name || "School",
        }));
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}
