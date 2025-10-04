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
  status: 'pending' | 'partial' | 'paid' | 'overdue' | 'draft' | 'cancelled';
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
  class_section_id: string;
  course_id: string | null;
  term_id: string;
  name: string;
  assessment_type: string;
  date: string | null;
  total_marks: number | null;
  passing_marks: number | null;
  status: 'draft' | 'published' | 'locked' | 'submitted' | 'verified' | 'hod_verified' | 'exam_verified' | 'released' | 'locked_for_release';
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
  class_sections?: {
    name: string;
  };
  courses?: {
    code: string;
  };
}

export interface Student {
  id: string;
  profile_id: string;
  admission_number: string;
  admission_date: string;
  status: 'active' | 'inactive' | 'graduated' | 'transferred';
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  guardian_relationship: string | null;
  medical_info: string | null;
}

export interface FeeProfile {
  id: string;
  tenant_id: string;
  school_id: string;
  name: string;
  description: string | null;
  amount: number;
  term_id: string | null;
  class_section_id: string | null;
  is_mandatory: boolean;
  created_at: string;
}

export interface Payment {
  id: string;
  invoice_id: string;
  amount: number;
  method: 'cash' | 'mpesa' | 'bank_transfer' | 'card' | 'airtel_money' | 'mtn_momo';
  payment_reference: string;
  status: 'pending' | 'completed' | 'failed' | 'cancelled' | 'refunded';
  provider: string | null;
  transaction_ref: string | null;
  phone_number: string | null;
  metadata: Record<string, unknown> | null;
  paid_at: string | null;
  processed_at: string | null;
  created_at: string;
  updated_at: string;
  idempotency_key: string | null;
  webhook_signature: string | null;
  payment_method?: string;
}

export interface ClassSection {
  id: string;
  name: string;
  program_id: string;
  academic_year_id: string | null;
  capacity: number | null;
  created_at: string;
}

export interface AcademicYear {
  id: string;
  name: string;
  school_id: string;
  tenant_id: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  created_at: string;
}

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  tenant_id: string;
}

export interface Communication {
  id: string;
  type: 'sms' | 'email' | 'whatsapp';
  subject: string | null;
  body: string;
  status: 'draft' | 'sending' | 'sent' | 'failed';
  created_at: string;
  created_by?: string | null;
  sent_at?: string | null;
  _count?: {
    recipients?: number;
    sent?: number;
    failed?: number;
    present?: number;
    absent?: number;
  };
}

export interface StudentWithProfile extends Student {
  profiles: Profile | null;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  credits: number | null;
  program_id: string;
  created_at: string;
}

export interface Organization {
  id: string;
  name: string;
  billing_contact_email: string | null;
  billing_contact_phone: string | null;
  currency: string;
  created_at: string;
  updated_at: string;
  tenants?: { count: number }[];
}

export interface PlanInstance {
  id: string;
  status: string;
  tenant_id: string;
  organization_id: string;
  template_id: string | null;
  template_snapshot: Record<string, unknown> | null;
  effective_date: string;
  end_date: string | null;
  cadence: string;
  monthly_price: number | null;
  annual_price: number | null;
  created_at: string;
  updated_at: string;
}

export interface PlanTemplate {
  id: string;
  name: string;
  status: string;
  pricing: unknown;
  features: Record<string, boolean | number>;
  parameters: Record<string, number>;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface UpgradeRequest {
  id: string;
  tenant_id: string;
  status: string;
  reason: string | null;
  created_at: string;
  tenant?: { name: string };
  requested_template?: { name: string };
}

export interface UsageSnapshot {
  tenant_id: string;
  snapshot_date: string;
  seats_used: number;
  staff_count: number;
  sms_sent: number;
  whatsapp_sent: number;
  api_calls?: number;
  storage_gb?: number;
  tenants?: { name: string };
}

export interface TestAccount {
  school: string;
  role: string;
  email: string;
  password: string;
  name: string;
  admission_number?: string;
  otp_channels?: string[];
  totp_enabled?: boolean;
}

export interface SeedResult {
  success: boolean;
  organizations?: unknown[];
  schools?: unknown[];
  test_accounts?: TestAccount[];
  summary?: unknown;
  message?: string;
  error?: string;
}

export interface CountryPreset {
  id: string;
  name: string;
  currency: unknown;
}

export interface LibraryTransaction {
  id: string;
  status: string;
  due_date: string;
  student?: {
    profile?: {
      full_name: string;
    };
    admission_number: string;
  };
  library_books?: {
    title: string;
  };
}

export interface BillingInvoice {
  id: string;
  invoice_number: string;
  status: string;
  total_amount: number;
  paid_amount: number;
  billing_period_start: string;
  billing_period_end: string;
  due_date: string;
  paid_at?: string;
  issued_at?: string;
  created_at: string;
  base_amount?: number;
  usage_charges?: number;
  addon_charges?: number;
  discount_amount?: number;
  tax_amount?: number;
  subtotal?: number;
  notes?: string;
  tenant_name?: string;
  plan_name?: string;
  tenant_id?: string;
  organization_id?: string;
}

export interface BillingHistoryItem {
  id: string;
  event_type: string;
  description: string;
  created_at: string;
  metadata: unknown;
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
  payment_method?: string;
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
  average: string;
  scores: number[];
}

export interface TermReport {
  student: {
    name: string;
    class: string;
    admissionNumber: string;
  };
  attendance: {
    total: number;
    present: number;
    rate: string;
  };
  academics: {
    overallAverage: string;
    totalAssessments: number;
    subjectPerformance: SubjectPerformance[];
  };
  generatedAt: string;
}

export interface FilterState {
  search: string;
  status: string;
  dateRange: string;
  amountMin: string;
  amountMax: string;
}
