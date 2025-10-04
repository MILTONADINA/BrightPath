/**
 * Type-safe database row types
 * Extracted from Supabase generated types for cleaner component usage
 */

import { Database } from '@/integrations/supabase/types';

// Table row types
export type AcademicYear = Database['public']['Tables']['academic_years']['Row'];
export type ClassSection = Database['public']['Tables']['class_sections']['Row'];
export type Course = Database['public']['Tables']['courses']['Row'];
export type Program = Database['public']['Tables']['programs']['Row'];
export type Term = Database['public']['Tables']['terms']['Row'];
export type Student = Database['public']['Tables']['students']['Row'];
export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Invoice = Database['public']['Tables']['invoices']['Row'];
export type Payment = Database['public']['Tables']['payments']['Row'];
export type FeeProfile = Database['public']['Tables']['fee_profiles']['Row'];
export type Assessment = Database['public']['Tables']['assessments']['Row'];
export type Grade = Database['public']['Tables']['grades']['Row'];
export type AttendanceSession = Database['public']['Tables']['attendance_sessions']['Row'];
export type AttendanceRecord = Database['public']['Tables']['attendance_records']['Row'];
export type NotificationTemplate = Database['public']['Tables']['notification_templates']['Row'];
export type LibraryBook = Database['public']['Tables']['library_books']['Row'];
export type LibraryTransaction = Database['public']['Tables']['library_transactions']['Row'];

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
  class_sections?: ClassSection;
  courses?: Course;
  terms?: Term;
};

export type LibraryTransactionWithDetails = LibraryTransaction & {
  library_books: LibraryBook;
  students: StudentWithProfile;
};

// Form data types
export type CourseFormData = {
  program_id: string;
  code: string;
  name: string;
  credits: number;
  department_id?: string;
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
  term_number: number;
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
  class_section_id?: string;
};

export type AssessmentFormData = {
  class_section_id: string;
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
