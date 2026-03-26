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
  require_approval?: boolean | null;
}

export interface CommunicationTemplate {
  id: string;
  tenant_id: string;
  organization_id?: string | null;
  template_name: string;
  template_type:
    | "announcement"
    | "alert"
    | "reminder"
    | "newsletter"
    | "emergency";
  subject_template?: string | null;
  body_template: string;
  variables?: Record<string, string> | null;
  default_channels: string[];
  requires_approval: boolean;
  is_active: boolean;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface MessageApproval {
  id: string;
  tenant_id: string;
  message_id: string;
  reviewer_role: string;
  reviewer_id?: string | null;
  status: "pending" | "approved" | "rejected";
  rejection_reason?: string | null;
  created_at: string;
  updated_at: string;
}

export interface MessageApprovalWithDetails extends MessageApproval {
  recipient_count: number;
  message_preview: string;
  requested_by_profile?: {
    full_name: string;
    email?: string;
  } | null;
  reviewed_by_profile?: {
    full_name: string;
  } | null;
}
