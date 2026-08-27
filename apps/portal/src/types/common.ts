/**
 * Common Type Definitions
 * Shared interfaces for components to eliminate `any` types
 */

export type { Invoice } from "./invoice";

export interface Assessment {
  id: string;
  class_id: string;
  course_id: string | null;
  term_id: string;
  name: string;
  assessment_type: string;
  date: string | null;
  total_marks: number | null;
  passing_marks: number | null;
  status:
    | "draft"
    | "published"
    | "locked"
    | "submitted"
    | "verified"
    | "hod_verified"
    | "exam_verified"
    | "released"
    | "locked_for_release";
  workflow_status: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  hod_verified_by: string | null;
  hod_verified_at: string | null;
  hod_comments: string | null;
  exam_verified_by: string | null;
  exam_verified_at: string | null;
  exam_comments: string | null;
  released_by: string | null;
  released_at: string | null;
  release_comments: string | null;
  _count?: {
    grades?: number;
  };
  classes?: {
    name: string;
  };
  courses?: {
    code: string;
  };
}

export interface Student {
  id: string;
  profile_id: string | null;
  school_id: string;
  admission_number: string;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  gender: string | null;
  address: string | null;
  enrollment_date?: string | null; // Deprecated: Use admission_date
  graduation_date: string | null;
  household_id: string | null;
  status: "active" | "inactive" | "graduated" | "transferred";
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  medical_info: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
  admission_date: string | null; // Canonical DB column
  guardian_relationship?: string | null;
}

export type GradeStatus =
  | "draft"
  | "published"
  | "locked"
  | "submitted"
  | "verified"
  | "hod_verified"
  | "exam_verified"
  | "released"
  | "locked_for_release";

// Re-export StudentWithProfile from database types for convenience
// Note: database.ts has the canonical definition
export type { StudentWithProfile } from "./database";

export interface FeeProfile {
  id: string;
  tenant_id: string;
  school_id: string;
  name: string;
  description: string | null;
  amount: string;
  term_id: string | null;
  class_id: string | null;
  is_mandatory: boolean;
  currency: string;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  invoice_id: string;
  amount: string;
  payment_method:
    | "cash"
    | "mpesa"
    | "bank_transfer"
    | "card"
    | "airtel_money"
    | "mtn_momo";
  reference: string | null;
  status: "pending" | "completed" | "failed" | "cancelled" | "refunded";
  payment_date: string;
  transaction_id: string | null;
  metadata: Record<string, unknown> | null;
  tenant_id: string;
  created_at: string;
  // Legacy aliases for backward compatibility
  method?:
    | "cash"
    | "mpesa"
    | "bank_transfer"
    | "card"
    | "airtel_money"
    | "mtn_momo";
  payment_reference?: string;
  provider?: string | null;
  transaction_ref?: string | null;
  phone_number?: string | null;
  paid_at?: string | null;
  processed_at?: string | null;
  updated_at?: string;
  idempotency_key?: string | null;
  webhook_signature?: string | null;
}

export interface ClassSection {
  id: string;
  name: string;
  program_id: string;
  academic_year_id: string | null;
  capacity: number | null;
  created_at: string;
  school_id: string;
  description: string | null;
  class_level_id: string;
  class_group_id: string | null;
  updated_at: string;
}

export interface AcademicYear {
  id: string;
  tenant_id: string;
  school_id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  created_at: string;
  updated_at: string;
}

// Re-export Profile from database types for convenience
export type { Profile } from "./database";

export interface Communication {
  id: string;
  tenant_id: string;
  school_id: string;
  sender_id: string;
  recipient_type: string;
  recipient_id: string | null;
  channel: string;
  status: string;
  subject: string | null;
  message: string;
  scheduled_at: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
  // Alias properties for component compatibility
  type?: string;
  body?: string;
}

export interface Course {
  id: string;
  program_id: string;
  name: string;
  code: string;
  department_id: string | null;
  credits: number | null;
  created_at: string;
  school_id: string;
  description: string | null;
  subject_id: string;
  updated_at: string;
}

export interface Organization {
  id: string;
  name: string;
  billing_contact_email: string | null;
  billing_contact_phone: string | null;
  currency: string;
  created_at: string;
  updated_at: string;
  // Extended properties
  tenants?: Array<{ name: string }>;
}

export interface PlanInstance {
  id: string;
  tenant_id: string;
  organization_id: string;
  template_id: string;
  template_snapshot: unknown;
  status: string;
  effective_date: string;
  end_date: string | null;
  cadence: string;
  monthly_price: string;
  annual_price: string;
  created_at: string;
  updated_at: string;
}

export interface PlanTemplate {
  id: string;
  name: string;
  description?: string;
  tier?: string;
  status: "active" | "draft" | "archived";
  version: number;
  pricing: {
    monthly?: string;
    annual?: string;
    base_monthly?: string;
    base_annual?: string;
  };
  features: Record<string, unknown>;
  parameters: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface UpgradeRequest {
  id: string;
  tenant_id: string;
  organization_id: string;
  current_plan_id: string;
  requested_template_id: string;
  reason: string | null;
  status: string;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
  // Extended properties
  tenant?: { name: string };
  requested_template?: { name: string };
}

export interface UsageSnapshot {
  id: string;
  tenant_id: string;
  organization_id: string;
  snapshot_date: string;
  seats_used: number;
  sms_sent: number;
  whatsapp_sent: number;
  storage_used_mb: number;
  api_calls: number;
  created_at: string;
}

export * from "./common-admin";
export * from "./common-operations";
