/**
 * Common Type Definitions
 * Shared interfaces for components to eliminate `any` types
 */

export interface Invoice {
  id: string;
  invoice_number: string;
  student_id: string;
  term_id: string;
  total_amount: number;
  paid_amount: number;
  status: "pending" | "partial" | "paid" | "overdue" | "draft" | "cancelled";
  due_date: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  notes: string | null;
  last_reminder_sent_at: string | null;
  reminder_count: number;
}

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
  amount: number;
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
  amount: number;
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
  monthly_price: number;
  annual_price: number;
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
    monthly?: number;
    annual?: number;
    base_monthly?: number;
    base_annual?: number;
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

export interface TestAccount {
  id: string;
  tenant_id: string;
  email: string;
  role: string;
  status: string;
  expires_at: string | null;
  created_at: string;
  // Extended properties for seed results
  school?: string;
  name?: string;
  password?: string;
  totp_enabled?: boolean;
  otp_channels?: string[];
  admission_number?: string;
}

export interface SeedResult {
  success: boolean;
  entities?: Record<string, number>;
  error?: string;
  test_accounts?: Array<{
    school: string;
    role: string;
    name: string;
    email: string;
    password: string;
    totp_enabled?: boolean;
    otp_channels?: string[];
    admission_number?: string;
  }>;
}

export interface CountryPreset {
  id: string;
  name: string;
  currency: {
    code: string;
    symbol: string;
    name: string;
  };
  education: unknown;
  formats: unknown;
  messaging: unknown;
  created_at: string;
  updated_at: string;
}

export interface LibraryTransaction {
  id: string;
  tenant_id: string;
  book_id: string;
  student_id: string;
  issue_date: string;
  due_date: string;
  return_date: string | null;
  status: string;
  fine_amount: number;
  issued_by: string | null;
  returned_by: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface BillingInvoice {
  id: string;
  tenant_id: string | null;
  organization_id: string | null;
  plan_instance_id: string | null;
  invoice_number: string;
  billing_period_start: string;
  billing_period_end: string;
  total_amount: number;
  paid_amount: number;
  status: string;
  due_date: string | null;
  issued_at?: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  // Extended properties for billing details
  base_amount?: number;
  usage_charges?: number;
  addon_charges?: number;
  discount_amount?: number;
  tax_amount?: number;
  subtotal?: number;
  notes?: string;
  tenant_name?: string;
  plan_name?: string;
}

export interface BillingHistoryItem {
  id: string;
  tenant_id: string | null;
  organization_id: string | null;
  entity_type: string;
  entity_id: string | null;
  event_type: string;
  description: string;
  metadata: unknown;
  created_at: string;
}

export interface BillingNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  timestamp: Date;
  priority: string;
}

export interface InstallmentData {
  amount: string;
  dueDate: Date | undefined;
}

export interface PaymentWithInvoice extends Payment {
  invoices?: {
    invoice_number: string;
    students?: {
      profiles?: {
        full_name: string;
      };
    };
  };
}

export interface SubjectPerformance {
  subject: string;
  average: number;
  total: number;
  percentage: number;
}

export interface TermReport {
  termName: string;
  grades: Array<{
    subject: string;
    score: number;
    grade: string;
    remarks: string;
  }>;
  overall: {
    total: number;
    average: number;
    position: number;
    outOf: number;
  };
}

export interface FilterState {
  search: string;
  status: string;
  dateRange: string;
  amountMin: string;
  amountMax: string;
}

export interface SearchFilters {
  category?: string;
  status?: string;
  dateRange?: string;
  tags?: string[];
  customFilters?: Record<string, string>;
}

export interface StaffDepartment {
  department_id: string;
  department_name: string;
  department_code: string;
  is_primary: boolean;
}

export interface StaffMember {
  id: string;
  profile_id: string;
  employee_id: string; // DB column name
  school_id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  hire_date: string | null;
  status: string | null;
  created_at: string;
  updated_at: string;
  // Staff designation and type (Senior Master, DOS, Deputy, etc.)
  designation?: string | null;
  employee_type?: "teaching" | "administrative" | "support" | null;
  department?: "academics" | "administration" | "finance" | "support" | "sports" | "library" | null;
  // Legacy/extended properties for backward compatibility
  employee_number?: string; // Alias for employee_id
  department_id?: string | null;
  qualification?: string | null;
  specialization?: string | null;
  profiles?: {
    full_name: string;
    email: string;
    phone: string | null;
  } | null;
  departments?: StaffDepartment[];
  _count?: {
    timetable_entries: number;
  };
}

export interface Department {
  id: string;
  school_id: string;
  name: string;
  code: string;
  description: string | null;
  hod_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface TeacherAssignment {
  id: string;
  teacher_id: string;
  course_id: string;
  class_id: string;
  academic_year_id: string;
  created_at: string;
}
