export interface StudentCSVRow {
  full_name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  gender: "male" | "female" | "other";
  admission_number: string;
  admission_date?: string;
  guardian_name: string;
  guardian_phone: string;
  guardian_email: string;
  guardian_relationship: string;
  medical_info?: string;
}

export interface StaffCSVRow {
  full_name: string;
  email: string;
  phone: string;
  role: string; // canonical backend staff role
  department_name?: string;
  hire_date: string;
}

export interface CourseCSVRow {
  code: string;
  name: string;
  program?: string;
  department?: string;
  credits?: number;
  description?: string;
}

export interface FeeStructureCSVRow {
  name: string;
  description?: string;
  /**
   * The raw cell text. A CSV never carries a JS number, and the fee amount
   * reaches the backend as an exact decimal string (@IsExactMoney), so it is
   * never coerced to a float on the way through.
   */
  amount: string | number;
  due_date?: string;
  category?: string;
  is_mandatory?: boolean;
}

export interface ImportResult {
  success: number;
  failed: number;
  errors: Array<{
    row: number;
    error: string;
    data: Partial<StudentCSVRow | StaffCSVRow | CourseCSVRow | FeeStructureCSVRow>;
  }>;
}

export interface ImportContext {
  userId: string;
  tenantId: string;
  schoolId: string;
}
