import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import type { CommunicationWithDetails, CommunicationRecipient } from "@/types/communication";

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
        .select(`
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
          )
        `)
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return (data || []) as CommunicationWithDetails[];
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
      if (!profile?.tenant_id) throw new Error("No tenant");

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
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      const { error } = await supabase
        .from("communications")
        .update({ status: "sending", sent_at: new Date().toISOString() })
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;
      return { id };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communications"] });
      toast({ title: "Communication sent" });
    },
  });
}

export function useAddCommunicationRecipients() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      communicationId: string;
      recipients: Array<{
        recipient_id: string;
        recipient_type: "student" | "parent" | "staff";
      }>;
    }) => {
      const { error } = await supabase
        .from("communication_recipients")
        .insert(
          data.recipients.map(r => ({
            communication_id: data.communicationId,
            recipient_id: r.recipient_id,
            recipient_type: r.recipient_type,
            status: "pending",
          }))
        );

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communications"] });
      toast({ title: "Recipients added" });
    },
  });
}

export function useStudentsForCommunication() {
  return useQuery({
    queryKey: ["students_for_communication"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("students")
        .select(`
          id,
          profiles:profile_id (
            full_name,
            email
          )
        `);

      if (error) throw error;
      return data || [];
    },
  });
}

export function useParentsForCommunication() {
  return useQuery({
    queryKey: ["parents_for_communication"],
    queryFn: async () => {
      // Parents are students' guardians - query students with guardian info
      const { data, error } = await supabase
        .from("students")
        .select("guardian_name, guardian_email, guardian_phone")
        .not("guardian_email", "is", null);

      if (error) throw error;
      return data || [];
    },
  });
}

export function useStaffForCommunication() {
  return useQuery({
    queryKey: ["staff_for_communication"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("staff")
        .select(`
          id,
          profiles:profile_id (
            full_name,
            email
          )
        `);

      if (error) throw error;
      return data || [];
    },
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
  return useQuery({
    queryKey: ["unread_messages", parentProfileId, studentId],
    queryFn: async () => {
      if (!parentProfileId) return [];

      // Get communications where parent is a recipient and not read
      const { data: recipients, error } = await supabase
        .from("communication_recipients")
        .select(`
          id,
          status,
          read_at,
          communications!inner(
            id,
            type,
            subject,
            body,
            created_at,
            sent_at,
            profiles:created_by(
              full_name
            )
          )
        `)
        .eq("recipient_id", parentProfileId)
        .eq("recipient_type", "parent")
        .is("read_at", null)
        .order("communications.created_at", { ascending: false })
        .limit(50);

      if (error) throw error;

      // If studentId is provided, filter by student-related communications
      // (This would require additional logic to link communications to students)
      return (recipients || []).map(r => ({
        id: r.communications.id,
        type: r.communications.type,
        subject: r.communications.subject,
        body: r.communications.body,
        created_at: r.communications.created_at,
        sent_at: r.communications.sent_at,
        sender_name: r.communications.profiles?.full_name || "School",
      }));
    },
    enabled: !!parentProfileId,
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
        .from("enrollments")
        .select("class_section_id")
        .eq("student_id", studentId)
        .eq("status", "active")
        .maybeSingle();

      if (!enrollment) return [];

      // Get communications sent to the class or all students
      const { data: communications, error } = await supabase
        .from("communications")
        .select(`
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
        `)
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
      return (communications || []).filter(comm => {
        const recipients = (comm.communication_recipients || []) as CommunicationRecipient[];
        return recipients.some((r: CommunicationRecipient) =>
          r.recipient_type === "student" && r.recipient_id === studentId
        ) || recipients.length === 0; // If no specific recipients, it's a broadcast
      }).map(comm => ({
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
