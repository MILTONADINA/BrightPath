import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";

// Note: Communications table doesn't exist yet - returning empty data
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
    queryFn: async () => [] as CommunicationWithDetails[],
    enabled: !!profile?.tenant_id,
  });
}

export function useSendCommunication() {
  return useMutation({
    mutationFn: async (id: string) => {
      console.log("Send communication:", id);
      return { id };
    },
  });
}

export function useCreateCommunication() {
  return useMutation({
    mutationFn: async (data: any) => {
      console.log("Create communication:", data);
      return { id: "stub-id", ...data };
    },
  });
}

export function useAddCommunicationRecipients() {
  return useMutation({
    mutationFn: async (data: { communicationId: string; recipients: any[] }) => {
      console.log("Add recipients:", data);
      return data;
    },
  });
}

export function useStudentsForCommunication() {
  return useQuery({
    queryKey: ["students_for_communication"],
    queryFn: async () => [],
  });
}

export function useParentsForCommunication() {
  return useQuery({
    queryKey: ["parents_for_communication"],
    queryFn: async () => [],
  });
}

export function useStaffForCommunication() {
  return useQuery({
    queryKey: ["staff_for_communication"],
    queryFn: async () => [],
  });
}

export const getCommunicationIcon = (type: string) => type;
export const getCommunicationColor = (type: string) => "default";
export const getStatusColor = (status: string) => "default";

