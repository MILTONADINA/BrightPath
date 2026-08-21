/**
 * Type-safe database row types
 * Extracted from Supabase generated types for cleaner component usage
 */

import { Database, Json } from "@/integrations/supabase/types";
import { AttendanceStatus } from "@/lib/constants/attendance";

// ============================================
// Core Table Row Types
// ============================================
export type AcademicYear =
  Database["public"]["Tables"]["academic_years"]["Row"];
export type ClassSection =
  Database["public"]["Tables"]["classes"]["Row"];
export type Course = Database["public"]["Tables"]["courses"]["Row"];
export type Program = Database["public"]["Tables"]["programs"]["Row"];
export type Term = Database["public"]["Tables"]["terms"]["Row"];
export type Student = Database["public"]["Tables"]["students"]["Row"];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Invoice = Database["public"]["Tables"]["invoices"]["Row"];
export type Payment = Database["public"]["Tables"]["payments"]["Row"];
// Fee structure type (actual table is fee_structures, not fee_profiles)
export type FeeStructure = Database["public"]["Tables"]["fee_structures"]["Row"];
/** @deprecated Use FeeStructure instead */
export type FeeProfile = FeeStructure;
export type Assessment = Database["public"]["Tables"]["assessments"]["Row"];
export type Grade = Database["public"]["Tables"]["grades"]["Row"];
export type AttendanceSession =
  Database["public"]["Tables"]["attendance_records"]["Row"];
export type AttendanceRecord =
  Database["public"]["Tables"]["attendance_entries"]["Row"];
// Notification templates - use communication_templates table
export type NotificationTemplate = Database["public"]["Tables"]["communication_templates"]["Row"];
// Library types - now properly mapped
export type LibraryBook = Database["public"]["Tables"]["library_books"]["Row"];
export type LibraryBorrowing = Database["public"]["Tables"]["library_borrowings"]["Row"];
/** @deprecated Use LibraryBorrowing instead */
export type LibraryTransaction = LibraryBorrowing;
export type LibraryFine = Database["public"]["Tables"]["library_fines"]["Row"];
export type LibraryReservation = Database["public"]["Tables"]["library_reservations"]["Row"];
export type Department = Database["public"]["Tables"]["departments"]["Row"];
export type Staff = Database["public"]["Tables"]["staff"]["Row"];
export type CourseMaterial =
  Database["public"]["Tables"]["course_materials"]["Row"];
// Receipt is part of Payment (use payment.receipt_number field)
/** @deprecated Use Payment type with receipt_number field instead */
export type Receipt = Payment & { receipt_number: string };

// ============================================
// Assignment Types
// ============================================
export type Assignment = Database["public"]["Tables"]["lms_assignments"]["Row"];
export type AssignmentSubmission = Database["public"]["Tables"]["assignment_submissions"]["Row"];
// Assignment/Submission files are embedded in the main tables as JSON/attachments
export type AssignmentFile = { name: string; url: string; type: string; size: number };
export type SubmissionFile = { name: string; url: string; type: string; size: number };

// Assignment status types
export type AssignmentStatus = "draft" | "published" | "closed" | "archived";
export type SubmissionStatus = "pending" | "submitted" | "graded" | "returned" | "not_started" | "in_progress" | "late";
export type AssignmentType = "homework" | "quiz" | "project" | "exam" | "other";

// ============================================
// Communication Types
// ============================================
export type Message = Database["public"]["Tables"]["messages"]["Row"];
export type Notification = Database["public"]["Tables"]["notifications"]["Row"];
export type BroadcastLog = Database["public"]["Tables"]["broadcast_logs"]["Row"];
export type CommunicationLog = Database["public"]["Tables"]["communication_logs"]["Row"];
/** @deprecated Use CommunicationLog instead */
export type CommunicationPermission = CommunicationLog;

// ============================================
// Platform/Organization Types
// ============================================
export type Organization = Database["public"]["Tables"]["organizations"]["Row"];
export type Tenant = Database["public"]["Tables"]["tenants"]["Row"];
/** @deprecated Use Organization instead - schools table doesn't exist */
export type School = Organization;
// Tenant tier is a string field, not an enum
export type TenantTier = "free" | "starter" | "professional" | "enterprise";
// Activity logs use audit_logs table
export type ActivityLog = Database["public"]["Tables"]["audit_logs"]["Row"];
export type AuditLog = Database["public"]["Tables"]["audit_logs"]["Row"];

// ============================================
// Subscription/Plan Types
// ============================================
export type PlanDefinition = Database["public"]["Tables"]["plan_definitions"]["Row"];
/** @deprecated Use PlanDefinition instead */
export type PlanTemplate = PlanDefinition;
export type TenantSubscription = Database["public"]["Tables"]["tenant_subscription"]["Row"];
/** @deprecated Use TenantSubscription instead */
export type TenantPlan = TenantSubscription;
export type PlanCatalog = Database["public"]["Tables"]["plan_catalog"]["Row"];
/** @deprecated Use PlanCatalog instead */
export type AddonCatalog = PlanCatalog;
export type PlanEntitlement = Database["public"]["Tables"]["plan_entitlements"]["Row"];
/** @deprecated Plan entitlements now come from plan_entitlements table */
export type TenantAddon = PlanEntitlement;
// Upgrade requests would go through support - no dedicated table
export type UpgradeRequest = { tenant_id: string; requested_plan: string; status: string };

// ============================================
// HOD/Delegation Types
// ============================================
// Department delegations use staff_departments table
export type StaffDepartment = Database["public"]["Tables"]["staff_departments"]["Row"];
/** @deprecated Use StaffDepartment instead */
export type DepartmentDelegation = StaffDepartment;

// Extended types with relations
export type ClassSectionWithProgram = ClassSection & {
  programs?: Partial<Program> | { name: string };
};

export type CourseWithRelations = Course & {
  programs?: Partial<Program> | { name: string };
  departments?: Partial<{
    id: string;
    name: string;
    code: string;
  }>;
};

export type StudentWithProfile = Student & {
  profiles: Profile;
};

export type InvoiceWithStudent = Invoice & {
  students: StudentWithProfile;
};

export type InvoiceWithItems = Invoice & {
  invoice_items: Array<{
    id: string;
    description: string;
    amount: number;
    fee_profile_id: string | null;
    created_at: string;
  }>;
};

export type PaymentWithInvoice = Payment & {
  invoices?: Invoice;
};

export type GradeWithDetails = Grade & {
  students: StudentWithProfile;
  assessments: Assessment;
};

export type AssessmentWithRelations = Assessment & {
  classes?: ClassSection;
  courses?: Course;
  terms?: Term;
};

export type LibraryTransactionWithDetails = LibraryTransaction & {
  library_books: LibraryBook;
  students: StudentWithProfile;
};

export type MessageWithDetails = Message & {
  sender?: Profile;
  recipient_ids?: string[];
};

export type OrganizationWithDetails = Organization & {
  billing_contact_email?: string | null;
  billing_contact_phone?: string | null;
  currency?: string;
  tenants?: unknown[];
};

export type ActivityLogWithUser = ActivityLog & {
  user_id?: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  metadata?: unknown;
};

export type PlanTemplateWithFeatures = PlanTemplate & {
  name: string;
  tier: string;
  price_monthly?: number;
  price_yearly?: number;
  features?: Json;
};

export type StaffWithProfile = Staff & {
  profiles?: Profile;
};

export type DepartmentWithHOD = Department & {
  hod_id?: string;
  profiles?: Profile;
};

export type CourseMaterialWithDetails = CourseMaterial & {
  uploaded_by?: string;
  class_id?: string;
  course_id?: string;
};

export type ReceiptWithPayment = Receipt & {
  payment_id: string;
  receipt_number: string;
  issued_at?: string;
};

export type DelegationWithProfiles = DepartmentDelegation & {
  delegate_id: string;
  delegator_id: string;
  department_id: string;
  permission: string;
};

// ============================================
// Extended Student Types with Relations
// ============================================
export interface StudentWithFullProfile
  extends Omit<
    Student,
    | "admission_date"
    | "guardian_name"
    | "guardian_phone"
    | "guardian_email"
    | "guardian_relationship"
    | "medical_info"
  > {
  profile: Partial<Profile> & {
    full_name?: string;
    email?: string;
    phone?: string | null;
    date_of_birth?: string | null;
    gender?: string | null;
    address?: string | null;
    avatar_url?: string | null;
  };
  enrollments?: Array<{
    id: string;
    class_id: string;
    classes?: {
      id: string;
      name: string;
      program_id?: string;
    };
  }>;
  admission_number: string;
  admission_date?: string | null;
  guardian_name?: string | null;
  guardian_phone?: string | null;
  guardian_email?: string | null;
  guardian_relationship?: string | null;
  medical_info?: string | null;
}

// ============================================
// Subscription & Billing Types
// ============================================
export interface SubscriptionInvoice {
  id: string;
  tenant_id?: string | null;
  organization_id?: string | null;
  plan_instance_id?: string | null;
  invoice_number: string;
  billing_period_start: string;
  billing_period_end: string;
  total_amount: number;
  paid_amount?: number | null;
  status: string;
  due_date?: string | null;
  paid_at?: string | null;
  created_at: string;
  updated_at: string;
}

// ============================================
// Audit & Security Types
// ============================================
export interface AuditLogEntry {
  id: string;
  tenant_id: string;
  user_id?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  old_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;
  ip_address?: string | null;
  user_agent?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
}

// ============================================
// Query Result Types (with relations)
// ============================================

// Attendance with relations
export interface AttendanceRecordWithRelations {
  id: string;
  student_id: string;
  status: AttendanceStatus;
  students: {
    admission_number: string;
    profiles: {
      full_name: string;
    } | null;
  } | null;
  attendance_sessions: {
    class_id: string;
    date: string;
  } | null;
}

// Class section with basic info
export interface ClassSectionBasic {
  id: string;
  name: string;
}

// Staff member with roles
export interface StaffMemberWithRoles {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  roles: string[];
}

// Department basic info
export interface DepartmentBasic {
  id: string;
  name: string;
  code?: string;
}

// Calendar event attendee
export interface CalendarEventAttendee {
  id: string;
  event_id: string;
  user_id: string;
  role: string;
  status: string;
  profiles?: {
    full_name: string;
    email: string;
  } | null;
}

// Invoice with student relations
export interface InvoiceWithStudentRelations {
  id: string;
  invoice_number: string;
  total_amount: number;
  paid_amount?: number | null;
  status: string;
  due_date?: string | null;
  created_at: string;
  students?: {
    id: string;
    admission_number: string;
    profiles?: {
      full_name: string;
      email?: string;
    } | null;
  } | null;
  terms?: {
    name: string;
  } | null;
}

// Flat row shape returned by GET /finance/invoices/export
// (backend FinanceInvoiceOpsService.exportInvoices). Distinct from the nested
// InvoiceWithStudentRelations used by the account-statement path.
export interface InvoiceExportRow {
  invoice_number: string;
  student_name: string;
  admission_number: string;
  student_email: string;
  term_name: string;
  /** ISO-4217 unit of this row's amounts, from `invoices.currency`. */
  currency: string;
  total_amount: number;
  amount_paid: number;
  balance: number;
  status: string;
  issue_date?: string | null;
  due_date?: string | null;
  created_at?: string | null;
}

// Payment with invoice relations
export interface PaymentWithInvoiceRelations {
  id: string;
  amount: number;
  /** ISO-4217 unit of `amount`, from `payments.currency`. */
  currency?: string | null;
  payment_method?: string | null;
  payment_date?: string | null;
  students?: {
    first_name?: string | null;
    last_name?: string | null;
    admission_number?: string | null;
  } | null;
  // Legacy statement rows may still expose these aliases.
  method?: string | null;
  paid_at?: string | null;
  status: string;
  created_at?: string | null;
  payment_reference?: string | null;
  transaction_ref?: string | null;
  idempotency_key?: string | null;
  invoices?: {
    invoice_number?: string;
    students?: {
      admission_number?: string;
      profiles?: {
        full_name?: string;
      } | null;
    } | null;
  } | null;
}

// Audit log entry
export interface AuditLogEntry {
  id: string;
  created_at: string;
  action: string;
  entity_type: string;
  user_id?: string | null;
  ip_address?: string | null;
  metadata?: Record<string, unknown> | null;
}

// Bank transaction with relations
export interface BankTransaction {
  id: string;
  bank_account_id: string;
  transaction_date: string;
  description: string | null;
  amount: number;
  type: "credit" | "debit";
  balance_after: number | null;
  reference_number: string | null;
  category: string | null;
  is_reconciled: boolean;
  bank_accounts?: {
    id: string;
    name: string;
    bank_name: string | null;
    account_number: string | null;
  } | null;
}

// Payment with invoice and student relations
export interface PaymentWithInvoiceAndStudent {
  id: string;
  payment_reference: string | null;
  amount: number;
  status: string;
  transaction_ref: string | null;
  paid_at: string | null;
  invoices?: {
    invoice_number: string;
    students?: {
      admission_number: string;
      profiles?: {
        full_name: string;
      } | null;
    } | null;
  } | null;
}

// ============================================
// Batch Operations Types
// ============================================
export interface BatchOperation {
  id: string;
  tenant_id: string;
  operation_type: string;
  entity_type: string;
  total_records: number;
  processed_records: number;
  failed_records: number;
  status: string;
  parameters: Record<string, unknown>;
  results?: Record<string, unknown>[] | null;
  error_log?: Record<string, unknown>[] | null;
  created_at: string;
  started_at?: string | null;
  completed_at?: string | null;
  created_by?: string | null;
}

// ============================================
// Class Section Extended Types
// ============================================
export interface ClassSectionWithDetails extends ClassSection {
  name: string;
  programs?: {
    name: string;
  };
}

// ============================================
// Department Extended Types
// ============================================
export interface DepartmentWithDetails extends Department {
  id: string;
  name: string;
  code: string;
  hod_id?: string | null;
}

// ============================================
// Course Extended Types
// ============================================
export interface CourseWithDetails extends Course {
  id: string;
  name: string;
  code: string;
  programs?: {
    id: string;
    name: string;
  };
}

// ============================================
// Analytics Event Types
// ============================================
export interface AnalyticsEventProperties {
  [key: string]: string | number | boolean | null | undefined;
}

// Form data types
export type CourseFormData = {
  program_id: string;
  code: string;
  name: string;
  credits: number;
  level: number;
  department_id?: string;
};

// Payload shape accepted by POST/PATCH /academic/courses (matches backend
// Create/UpdateCourseDto — course_code/course_name/credit_hours/level/program_id)
export type CoursePayload = {
  course_code: string;
  course_name: string;
  credit_hours: number;
  level: number;
  program_id?: string;
};

export type ProgramFormData = {
  school_id?: string;
  name: string;
  level: string;
  duration_years: number;
};

export type TermFormData = {
  academic_year_id: string;
  name: string;
  number: number;
  start_date: string;
  end_date: string;
  is_current?: boolean;
};

export type ClassSectionFormData = {
  program_id: string;
  academic_year_id: string;
  name: string;
  capacity?: number;
};

export type FeeProfileFormData = {
  name: string;
  description?: string;
  amount: number;
  is_mandatory: boolean;
  term_id?: string;
  class_id?: string;
};

export type AssessmentFormData = {
  class_id: string;
  course_id?: string;
  term_id: string;
  name: string;
  assessment_type: string;
  date?: string;
  total_marks?: number;
  passing_marks?: number;
};

export type CommunicationMessage = {
  id: string;
  subject: string | null;
  body: string;
  channel: string;
  status: string;
  created_at: string;
  recipient_ids: string[];
};

// Utility types
export type StatusType =
  | "draft"
  | "verified"
  | "published"
  | "active"
  | "inactive";
export type PaymentMethod = "cash" | "mpesa" | "bank_transfer" | "check";
export type PaymentStatus = "pending" | "completed" | "failed" | "cancelled";
export type InvoiceStatus = "pending" | "paid" | "overdue" | "cancelled";
