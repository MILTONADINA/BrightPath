/**
 * Communication dialog - shared types
 */

import type { CommunicationWithDetails } from "@/hooks/useCommunication";

export interface StudentRecipient {
  id: string;
  profiles: {
    full_name: string | null;
    email: string | null;
  } | null;
  admission_number?: string | null;
}

export interface ParentRecipient {
  /** Guardian's user_id (UUID) — the value the backend @IsUUID() recipient_id accepts. */
  recipient_id: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
}

export interface StaffRecipient {
  id: string;
  profiles: {
    full_name: string | null;
    email: string | null;
  } | null;
}

export interface ClassSection {
  id: string;
  name: string;
}

export interface Department {
  id: string;
  name: string;
}

export interface CommunicationFormData {
  type: string;
  subject: string;
  body: string;
  recipients: {
    students: string[];
    parents: string[];
    staff: string[];
  };
  parent_id: string | null;
}

export interface UseCommunicationDialogOptions {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  communication?: CommunicationWithDetails;
  isViewOnly?: boolean;
  initialMessage?: {
    parentId: string;
    subject?: string;
    body?: string;
    recipientType?: "students" | "parents" | "staff";
  };
}

export const getCommunicationIcon = (type: string) => {
  switch (type) {
    case "sms": return "\u{1F4F1}";
    case "email": return "\u{1F4E7}";
    case "whatsapp": return "\u{1F4AC}";
    default: return "\u{1F4E2}";
  }
};
