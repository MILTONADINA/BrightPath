/**
 * Common TypeScript types for the application
 * Replaces 'any' types throughout the codebase
 */

import type { Database } from '@/integrations/supabase/types';

// Database table types
export type Student = Database['public']['Tables']['students']['Row'];
export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Invoice = Database['public']['Tables']['invoices']['Row'];
export type Payment = Database['public']['Tables']['payments']['Row'];
export type Grade = Database['public']['Tables']['grades']['Row'];
export type Assessment = Database['public']['Tables']['assessments']['Row'];
export type Course = Database['public']['Tables']['courses']['Row'];
export type ClassSection = Database['public']['Tables']['class_sections']['Row'];
export type Program = Database['public']['Tables']['programs']['Row'];
export type Term = Database['public']['Tables']['terms']['Row'];
export type AcademicYear = Database['public']['Tables']['academic_years']['Row'];
export type Attendance = Database['public']['Tables']['attendance_records']['Row'];
export type AttendanceSession = Database['public']['Tables']['attendance_sessions']['Row'];
export type FeeProfile = Database['public']['Tables']['fee_profiles']['Row'];
export type InvoiceItem = Database['public']['Tables']['invoice_items']['Row'];
export type NotificationTemplate = Database['public']['Tables']['notification_templates']['Row'];
export type Notification = Database['public']['Tables']['notifications']['Row'];
export type UserRole = Database['public']['Tables']['user_roles']['Row'];
export type School = Database['public']['Tables']['schools']['Row'];
export type Department = Database['public']['Tables']['departments']['Row'];
export type LibraryBook = Database['public']['Tables']['library_books']['Row'];
export type LibraryTransaction = Database['public']['Tables']['library_transactions']['Row'];
export type MpesaSettings = Database['public']['Tables']['mpesa_settings']['Row'];

// Insert types (for creating new records)
export type StudentInsert = Database['public']['Tables']['students']['Insert'];
export type ProfileInsert = Database['public']['Tables']['profiles']['Insert'];
export type InvoiceInsert = Database['public']['Tables']['invoices']['Insert'];
export type PaymentInsert = Database['public']['Tables']['payments']['Insert'];
export type GradeInsert = Database['public']['Tables']['grades']['Insert'];
export type AssessmentInsert = Database['public']['Tables']['assessments']['Insert'];

// Update types (for updating existing records)
export type StudentUpdate = Database['public']['Tables']['students']['Update'];
export type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];
export type InvoiceUpdate = Database['public']['Tables']['invoices']['Update'];
export type PaymentUpdate = Database['public']['Tables']['payments']['Update'];
export type GradeUpdate = Database['public']['Tables']['grades']['Update'];
export type AssessmentUpdate = Database['public']['Tables']['assessments']['Update'];

// Enum types
export type AppRole = Database['public']['Enums']['app_role'];
export type StudentStatus = Database['public']['Enums']['student_status'];
export type InvoiceStatus = Database['public']['Enums']['invoice_status'];
export type PaymentStatus = Database['public']['Enums']['payment_status'];
export type PaymentMethod = Database['public']['Enums']['payment_method'];
export type AssessmentStatus = Database['public']['Enums']['assessment_status'];

// Extended types with relations
export interface StudentWithProfile extends Student {
  profiles: Profile;
}

export interface InvoiceWithStudent extends Invoice {
  students: Student;
}

export interface InvoiceWithItems extends Invoice {
  invoice_items: InvoiceItem[];
}

export interface GradeWithStudent extends Grade {
  students: Student;
}

export interface GradeWithAssessment extends Grade {
  assessments: Assessment;
}

export interface AssessmentWithCourse extends Assessment {
  courses: Course;
}

export interface EnrollmentWithDetails {
  id: string;
  student_id: string;
  class_section_id: string;
  academic_year_id: string;
  enrollment_date: string;
  status: string;
  students: Student;
  class_sections: ClassSection;
  academic_years: AcademicYear;
}

// Form types
export interface LoginFormData {
  email: string;
  password: string;
}

export interface SignUpFormData {
  email: string;
  password: string;
  fullName: string;
  tenantData: {
    schoolName: string;
    countryCode: string;
    currency: string;
    schoolType: string;
  };
}

export interface StudentFormData {
  full_name: string;
  email: string | null;
  phone: string | null;
  date_of_birth: string | null;
  gender: string | null;
  admission_number: string;
  admission_date: string;
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  guardian_relationship: string | null;
  medical_info: string | null;
}

export interface InvoiceFormData {
  student_id: string;
  term_id: string;
  due_date: string | null;
  notes: string | null;
  items: InvoiceItemFormData[];
}

export interface InvoiceItemFormData {
  description: string;
  amount: number;
  fee_profile_id: string | null;
}

export interface PaymentFormData {
  invoice_id: string;
  amount: number;
  method: PaymentMethod;
  payment_reference: string;
  notes: string | null;
}

export interface GradeFormData {
  student_id: string;
  assessment_id: string;
  score: number;
  grade: string | null;
  remarks: string | null;
}

export interface AssessmentFormData {
  name: string;
  course_id: string | null;
  class_section_id: string;
  term_id: string;
  assessment_type: string;
  date: string | null;
  total_marks: number | null;
  passing_marks: number | null;
}

// API Response types
export interface ApiResponse<T> {
  data: T | null;
  error: Error | null;
  status: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  count: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Component prop types
export interface DataTableColumn<T> {
  header: string;
  accessorKey?: keyof T;
  cell?: (row: T) => React.ReactNode;
}

export interface SelectOption {
  label: string;
  value: string;
}

export interface Alert {
  id: string;
  type: 'overdue_invoice' | 'low_attendance' | 'missing_grades' | 'system';
  severity: 'low' | 'medium' | 'high';
  message: string;
  timestamp: Date;
  actionUrl?: string;
}

// Chart/Analytics types
export interface ChartDataPoint {
  date: string;
  value: number;
  label?: string;
}

export interface AttendanceStatistics {
  present: number;
  absent: number;
  late: number;
  excused: number;
  total: number;
  rate: number;
}

export interface FinancialSummary {
  totalInvoiced: number;
  totalPaid: number;
  totalPending: number;
  collectionRate: number;
}

// Utility types
export type Nullable<T> = T | null;
export type Optional<T> = T | undefined;
export type ID = string;
export type Timestamp = string;
export type DateString = string;

// Event handler types
export type InputChangeHandler = React.ChangeEvent<HTMLInputElement>;
export type TextAreaChangeHandler = React.ChangeEvent<HTMLTextAreaElement>;
export type SelectChangeHandler = (value: string) => void;
export type FormSubmitHandler = React.FormEvent<HTMLFormElement>;
export type ButtonClickHandler = React.MouseEvent<HTMLButtonElement>;

// Hook return types
export interface UseQueryResult<T> {
  data: T | undefined;
  error: Error | null;
  isLoading: boolean;
  refetch: () => void;
}

export interface UseMutationResult<T, V> {
  mutate: (variables: V) => Promise<T>;
  mutateAsync: (variables: V) => Promise<T>;
  isLoading: boolean;
  error: Error | null;
}
