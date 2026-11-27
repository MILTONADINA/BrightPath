/**
 * Academic Data types (derived from database schema)
 */

export interface ApiError {
  message?: string;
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

export type AcademicYearInsert = Omit<AcademicYear, 'id' | 'created_at' | 'updated_at'>;

export interface Term {
  id: string;
  tenant_id: string;
  academic_year_id: string;
  name: string;
  number: number;
  start_date: string;
  end_date: string;
  is_current: boolean;
  created_at: string;
  updated_at: string;
}

export type TermInsert = Omit<Term, 'id' | 'created_at' | 'updated_at' | 'is_current'> & {
  is_current?: boolean;
};

export interface Program {
  id: string;
  tenant_id: string;
  school_id: string;
  name: string;
  code: string | null;
  level: string;
  duration_years: number;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export type ProgramInsert = Omit<Program, 'id' | 'created_at' | 'updated_at'>;

export interface ClassSection {
  id: string;
  tenant_id: string;
  school_id: string;
  name: string;
  code: string | null;
  grade_level_id: string | null;
  program_id: string | null;
  capacity: number | null;
  academic_year_id: string | null;
  created_at: string;
  updated_at: string;
}

export type ClassSectionInsert = Omit<ClassSection, 'id' | 'created_at' | 'updated_at'>;

export interface Course {
  id: string;
  tenant_id: string;
  school_id: string;
  name: string;
  code: string;
  description: string | null;
  credits: number | null;
  department_id: string | null;
  created_at: string;
  updated_at: string;
}

export type CourseInsert = Omit<Course, 'id' | 'created_at' | 'updated_at'>;
