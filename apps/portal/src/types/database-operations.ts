import type { ClassSection, Course, Department } from './database';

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
  amount: string;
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
export type StatusType = 'draft' | 'verified' | 'published' | 'active' | 'inactive';
export type PaymentMethod = 'cash' | 'mpesa' | 'bank_transfer' | 'check';
export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'cancelled';
export type InvoiceStatus = 'pending' | 'paid' | 'overdue' | 'cancelled';
