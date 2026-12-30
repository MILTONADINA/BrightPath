import type { Prisma } from '@prisma/client';

/** The wire `payload` of a version: the typed columns of its family. */
export function payloadView(
  row: Prisma.school_record_versionsGetPayload<object>,
) {
  if (row.family === 'staff_department') {
    return {
      staff_id: row.staff_id,
      department_id: row.department_id,
      is_primary: row.is_primary,
      role_in_dept: row.role_in_dept,
    };
  }
  if (row.family === 'staff_subject_assignment') {
    return {
      staff_id: row.staff_id,
      subject_id: row.subject_id,
      class_id: row.class_id,
      academic_year_id: row.academic_year_id,
      is_primary: row.is_primary,
    };
  }
  return {
    domain: row.domain,
    milestone_name: row.milestone_name,
    description: row.description,
    age_range_months_min: row.age_range_months_min,
    age_range_months_max: row.age_range_months_max,
    indicators: row.indicators,
    sort_order: row.sort_order,
  };
}
