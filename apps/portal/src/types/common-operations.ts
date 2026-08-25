import type { Payment } from "./common";

export interface LibraryTransaction {
  id: string;
  tenant_id: string;
  book_id: string;
  student_id: string;
  issue_date: string;
  due_date: string;
  return_date: string | null;
  status: string;
  fine_amount: string;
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
  total_amount: string;
  paid_amount: string;
  status: string;
  due_date: string | null;
  issued_at?: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  // Extended properties for billing details
  base_amount?: string;
  usage_charges?: string;
  addon_charges?: string;
  discount_amount?: string;
  tax_amount?: string;
  subtotal?: string;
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
  employee_type?: "full_time" | "part_time" | "contract" | "intern" | "consultant" | null;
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
