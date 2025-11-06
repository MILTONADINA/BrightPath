import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client.ts";
import { toast } from "@/hooks/use-toast";

export interface CommunicationWithDetails {
  id: string;
  type: string;
  subject: string | null;
  body: string;
  status: string;
  sent_at: string | null;
  created_at: string;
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
}

export function useCommunications(limit: number = 20) {
  const { profile } = useAuth();
  
  return useQuery({
    queryKey: ["communications", profile?.tenant_id, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await (supabase as unknown as unknown)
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

      const { data: result, error } = await (supabase as unknown as unknown)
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

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as unknown as unknown)
        .from("communications")
        .update({ status: "sending", sent_at: new Date().toISOString() })
        .eq("id", id);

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
      const { error } = await (supabase as unknown as unknown)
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
