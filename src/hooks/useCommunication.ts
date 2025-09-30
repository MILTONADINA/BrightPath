import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";

// Note: Communications table doesn't exist yet - placeholder only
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
      return [] as CommunicationWithDetails[];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCommunicationRecipients(communicationId: string) {
  return useQuery({
    queryKey: ["communication_recipients", communicationId],
    queryFn: async () => {
      return [] as CommunicationRecipient[];
    },
    enabled: !!communicationId,
  });
}

export function useCommunicationTemplates() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["communication_templates", profile?.tenant_id],
    queryFn: async () => {
      return [];
    },
    enabled: !!profile?.tenant_id,
  });
}

// Stub exports for components
export const useSendCommunication = useCommunications;
export const useCreateCommunication = useCommunications;
export const useStudentsForCommunication = useCommunications;
export const useParentsForCommunication = useCommunications;
export const useStaffForCommunication = useCommunications;
export const useAddCommunicationRecipients = useCommunicationRecipients;

export const getCommunicationIcon = (type: string) => type;
export const getCommunicationColor = (type: string) => "default";
export const getStatusColor = (status: string) => "default";

