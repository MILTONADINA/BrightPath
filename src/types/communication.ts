/**
 * Communication type definitions
 */

export interface CommunicationWithDetails {
  id: string;
  type: string;
  subject: string;
  body: string;
  status: string;
  sent_at?: string | null;
  created_at: string;
  profiles?: {
    full_name?: string;
    avatar_url?: string;
  } | null;
}

export interface CommunicationRecipient {
  id: string;
  communication_id: string;
  recipient_id: string;
  recipient_type: "student" | "staff" | "parent" | "guardian";
  status: "sent" | "delivered" | "read" | "failed";
  created_at: string;
  updated_at: string;
}

export interface CommunicationSettings {
  id: string;
  tenant_id: string;
  email_enabled: boolean;
  sms_enabled: boolean;
  push_enabled: boolean;
  email_from_address?: string | null;
  email_from_name?: string | null;
  sms_provider?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CommunicationTemplate {
  id: string;
  tenant_id: string;
  name: string;
  type: "email" | "sms" | "push";
  subject?: string | null;
  body: string;
  variables?: Record<string, string> | null;
  created_at: string;
  updated_at: string;
}

export interface MessageApproval {
  id: string;
  communication_id: string;
  approver_id: string;
  status: "pending" | "approved" | "rejected";
  comments?: string | null;
  created_at: string;
  updated_at: string;
}

