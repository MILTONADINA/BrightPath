import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type Communication = Database["public"]["Tables"]["communications"]["Row"];
type CommunicationInsert = Database["public"]["Tables"]["communications"]["Insert"];

export interface CommunicationWithDetails extends Communication {
  profiles: {
    full_name: string;
    avatar_url: string | null;
  } | null;
  _count?: {
    recipients: number;
    sent: number;
    failed: number;
  };
}

export interface CommunicationRecipient {
  id: string;
  communication_id: string;
  recipient_id: string;
  recipient_type: "student" | "parent" | "staff";
  status: "pending" | "sent" | "delivered" | "failed";
  sent_at: string | null;
  delivered_at: string | null;
  error_message: string | null;
  students?: {
    profiles: {
      full_name: string;
    };
  };
  profiles?: {
    full_name: string;
  };
}

// ============================================================================
// COMMUNICATION QUERIES
// ============================================================================

/**
 * Get communications for a school
 */
export function useCommunications(limit: number = 50) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["communications", profile?.school_id, limit],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("communications")
        .select(`
          *,
          profiles!communications_created_by_fkey(
            full_name,
            avatar_url
          )
        `)
        .eq("school_id", profile.school_id)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;

      // Get recipient counts for each communication
      const communicationsWithCounts = await Promise.all(
        (data || []).map(async (comm) => {
          // Count total recipients
          const { count: totalRecipients } = await supabase
            .from("communication_recipients")
            .select("id", { count: "exact", head: true })
            .eq("communication_id", comm.id);

          // Count sent
          const { count: sent } = await supabase
            .from("communication_recipients")
            .select("id", { count: "exact", head: true })
            .eq("communication_id", comm.id)
            .in("status", ["sent", "delivered"]);

          // Count failed
          const { count: failed } = await supabase
            .from("communication_recipients")
            .select("id", { count: "exact", head: true })
            .eq("communication_id", comm.id)
            .eq("status", "failed");

          return {
            ...comm,
            _count: {
              recipients: totalRecipients || 0,
              sent: sent || 0,
              failed: failed || 0,
            },
          };
        })
      );

      return communicationsWithCounts as CommunicationWithDetails[];
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get communication recipients
 */
export function useCommunicationRecipients(communicationId: string) {
  return useQuery({
    queryKey: ["communication_recipients", communicationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("communication_recipients")
        .select(`
          *,
          students(
            profiles(full_name)
          ),
          profiles(full_name)
        `)
        .eq("communication_id", communicationId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as unknown as CommunicationRecipient[];
    },
    enabled: !!communicationId,
  });
}

/**
 * Get communication templates
 */
export function useCommunicationTemplates() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["communication_templates", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("communication_templates")
        .select("*")
        .eq("school_id", profile.school_id)
        .order("name");

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.school_id,
  });
}

// ============================================================================
// COMMUNICATION MUTATIONS
// ============================================================================

/**
 * Create communication
 */
export function useCreateCommunication() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<CommunicationInsert, "created_by" | "school_id">) => {
      const { data: result, error } = await supabase
        .from("communications")
        .insert({
          ...data,
          created_by: profile?.id!,
          school_id: profile?.school_id!,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communications"] });
      toast.success("Communication created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create communication: ${error.message}`);
    },
  });
}

/**
 * Send communication
 */
export function useSendCommunication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (communicationId: string) => {
      // This would typically call a backend function to send SMS/Email
      // For now, we'll simulate the sending process
      
      // Update communication status
      const { error: commError } = await supabase
        .from("communications")
        .update({ 
          status: "sending",
          sent_at: new Date().toISOString()
        })
        .eq("id", communicationId);

      if (commError) throw commError;

      // Simulate sending to recipients
      // In a real implementation, this would call your SMS/Email service
      const { data: recipients } = await supabase
        .from("communication_recipients")
        .select("id")
        .eq("communication_id", communicationId);

      if (recipients) {
        // Simulate sending to each recipient
        for (const recipient of recipients) {
          // Simulate success/failure
          const success = Math.random() > 0.1; // 90% success rate
          
          await supabase
            .from("communication_recipients")
            .update({
              status: success ? "sent" : "failed",
              sent_at: success ? new Date().toISOString() : null,
              error_message: success ? null : "Delivery failed"
            })
            .eq("id", recipient.id);
        }
      }

      // Update communication status
      const { error: finalError } = await supabase
        .from("communications")
        .update({ status: "sent" })
        .eq("id", communicationId);

      if (finalError) throw finalError;

      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communications"] });
      queryClient.invalidateQueries({ queryKey: ["communication_recipients"] });
      toast.success("Communication sent successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to send communication: ${error.message}`);
    },
  });
}

/**
 * Create communication template
 */
export function useCreateCommunicationTemplate() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: { name: string; subject: string; content: string; type: "sms" | "email" }) => {
      const { data: result, error } = await supabase
        .from("communication_templates")
        .insert({
          ...data,
          school_id: profile?.school_id!,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communication_templates"] });
      toast.success("Template created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create template: ${error.message}`);
    },
  });
}

// ============================================================================
// RECIPIENT MANAGEMENT
// ============================================================================

/**
 * Add recipients to communication
 */
export function useAddCommunicationRecipients() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      communicationId,
      recipients,
    }: {
      communicationId: string;
      recipients: {
        recipient_id: string;
        recipient_type: "student" | "parent" | "staff";
      }[];
    }) => {
      const recipientData = recipients.map(recipient => ({
        communication_id: communicationId,
        recipient_id: recipient.recipient_id,
        recipient_type: recipient.recipient_type,
        status: "pending" as const,
      }));

      const { data, error } = await supabase
        .from("communication_recipients")
        .insert(recipientData)
        .select();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["communication_recipients"] });
      queryClient.invalidateQueries({ queryKey: ["communications"] });
      toast.success("Recipients added successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to add recipients: ${error.message}`);
    },
  });
}

/**
 * Get students for communication
 */
export function useStudentsForCommunication() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["students_for_communication", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("students")
        .select(`
          id,
          profiles!inner(
            full_name,
            email,
            phone,
            school_id
          )
        `)
        .eq("profiles.school_id", profile.school_id)
        .order("profiles.full_name");

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get parents for communication
 */
export function useParentsForCommunication() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["parents_for_communication", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      // Get parents through their children
      const { data, error } = await supabase
        .from("students")
        .select(`
          id,
          guardian_name,
          guardian_phone,
          guardian_email,
          profiles!inner(
            full_name,
            school_id
          )
        `)
        .eq("profiles.school_id", profile.school_id)
        .not("guardian_phone", "is", null)
        .order("guardian_name");

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get staff for communication
 */
export function useStaffForCommunication() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["staff_for_communication", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("staff")
        .select(`
          id,
          profiles!inner(
            full_name,
            email,
            phone,
            school_id
          )
        `)
        .eq("profiles.school_id", profile.school_id)
        .order("profiles.full_name");

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.school_id,
  });
}

// ============================================================================
// COMMUNICATION HELPERS
// ============================================================================

/**
 * Communication type definitions
 */
export const COMMUNICATION_TYPES = {
  SMS: "sms",
  EMAIL: "email",
  WHATSAPP: "whatsapp",
} as const;

/**
 * Get communication icon
 */
export function getCommunicationIcon(type: string): string {
  const iconMap: Record<string, string> = {
    [COMMUNICATION_TYPES.SMS]: "📱",
    [COMMUNICATION_TYPES.EMAIL]: "📧",
    [COMMUNICATION_TYPES.WHATSAPP]: "💬",
  };
  
  return iconMap[type] || "📢";
}

/**
 * Get communication color
 */
export function getCommunicationColor(type: string): string {
  const colorMap: Record<string, string> = {
    [COMMUNICATION_TYPES.SMS]: "text-green-600",
    [COMMUNICATION_TYPES.EMAIL]: "text-blue-600",
    [COMMUNICATION_TYPES.WHATSAPP]: "text-green-600",
  };
  
  return colorMap[type] || "text-gray-600";
}

/**
 * Get status color
 */
export function getStatusColor(status: string): string {
  const colorMap: Record<string, string> = {
    draft: "text-gray-600",
    sending: "text-yellow-600",
    sent: "text-green-600",
    failed: "text-red-600",
  };
  
  return colorMap[status] || "text-gray-600";
}
