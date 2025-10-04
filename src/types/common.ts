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

export interface AcademicYear {
  id: string;
  school_id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  created_at: string;
  updated_at: string;
}

export interface Term {
  id: string;
  academic_year_id: string;
  school_id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  created_at: string;
  updated_at: string;
}

export interface ClassLevel {
  id: string;
  school_id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface ClassGroup {
  id: string;
  school_id: string;
  name: string;
  description: string | null;
  class_level_id: string;
  created_at: string;
  updated_at: string;
}

export interface ClassSection {
  id: string;
  school_id: string;
  name: string;
  description: string | null;
  class_level_id: string;
  class_group_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  school_id: string;
  name: string;
  code: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Course {
  id: string;
  school_id: string;
  name: string;
  code: string;
  description: string | null;
  subject_id: string;
  created_at: string;
  updated_at: string;
}

export interface Student {
  id: string;
  school_id: string;
  profile_id: string;
  admission_number: string;
  class_section_id: string | null;
  date_of_admission: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  profiles: {
    full_name: string;
    gender: string | null;
    date_of_birth: string | null;
    email: string;
    phone: string | null;
    address: string | null;
  };
}

export interface Profile {
  id: string;
  user_id: string | null;
  school_id: string | null;
  full_name: string;
  first_name: string | null;
  last_name: string | null;
  gender: string | null;
  date_of_birth: string | null;
  email: string;
  phone: string | null;
  address: string | null;
  photo_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface FeeProfile {
  id: string;
  school_id: string;
  name: string;
  description: string | null;
  amount: number;
  currency: string;
  created_at: string;
  updated_at: string;
}

export interface GradeCategory {
  id: string;
  school_id: string;
  name: string;
  weight: number;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface GradeItem {
  id: string;
  school_id: string;
  name: string;
  description: string | null;
  max_score: number;
  grade_category_id: string;
  created_at: string;
  updated_at: string;
}

export interface GradeRecord {
  id: string;
  student_id: string;
  grade_item_id: string;
  score: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceRecord {
  id: string;
  student_id: string;
  class_section_id: string;
  date: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  school_id: string;
  recipient_id: string | null;
  type: string;
  subject: string;
  body: string;
  status: 'sent' | 'delivered' | 'read' | 'failed';
  created_at: string;
  updated_at: string;
}

export interface MessageTemplate {
  id: string;
  school_id: string;
  name: string;
  type: string;
  subject: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export interface CountryPreset {
  id: string;
  name: string;
  currency: unknown;
  education: unknown;
  formats: unknown;
  messaging: unknown;
  created_at: string;
  updated_at: string;
}

export interface SearchFilters {
  category?: string;
  status?: string;
  dateRange?: string;
  tags?: string[];
  customFilters?: Record<string, string>;
}

export interface StaffMember {
  id: string;
  profile_id: string;
  employee_number: string;
  department_id: string | null;
  position: string | null;
  hire_date: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  profiles?: {
    full_name: string;
    email: string;
    phone: string | null;
  };
  departments?: {
    name: string;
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
  class_section_id: string;
  academic_year_id: string;
  created_at: string;
}
