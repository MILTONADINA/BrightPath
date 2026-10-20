export interface EnrollmentFilters {
  classSectionId?: string;
  academicYearId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface EnrollmentCreateInput {
  student_id: string;
  class_section_id: string;
  grade_level_id: string;
  academic_year_id: string;
  tenant_id: string;
  enrollment_date?: string;
}
