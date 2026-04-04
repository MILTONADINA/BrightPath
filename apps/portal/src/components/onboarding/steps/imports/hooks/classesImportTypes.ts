export interface ValidationError {
  row: number;
  field: string;
  message: string;
  value?: string;
}

export interface ParsedClass {
  row: number;
  name: string;
  program: string;
  capacity?: number;
  academic_year?: string;
  class_teacher_email?: string;
}

export interface ImportResult {
  total: number;
  successful: number;
  failed: number;
  errors: ValidationError[];
}
