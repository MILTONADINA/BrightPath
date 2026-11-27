import { ENROLLED_STATUSES } from '../students/enrollment-status';

function asString(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value);
  return fallback;
}

export function flattenStudentExportRow(
  student: Record<string, unknown>,
  tenantId: string,
) {
  const enrollments = student.student_enrollments as
    Array<Record<string, unknown>> | undefined;
  const tenantEnrollments = enrollments?.filter((enrollment) => {
    const classSection = enrollment.class_sections as
      Record<string, unknown> | undefined;
    const gradeLevel = enrollment.grade_levels as
      Record<string, unknown> | undefined;
    return (
      (!enrollment.tenant_id || enrollment.tenant_id === tenantId) &&
      (!classSection?.tenant_id || classSection.tenant_id === tenantId) &&
      (!gradeLevel?.tenant_id || gradeLevel.tenant_id === tenantId)
    );
  });
  // Skip soft-deleted enrollments: DELETE /enrollments/:id sets deleted_at
  // but leaves status unchanged, so a tombstoned row still matches
  // ENROLLED_STATUSES.
  const enrollment = tenantEnrollments?.find(
    (candidate: Record<string, unknown>) =>
      !candidate.deleted_at &&
      ENROLLED_STATUSES.includes(candidate.status as string),
  );
  const profiles = student.profiles as Record<string, unknown> | undefined;
  const profileName =
    !profiles?.tenant_id || profiles.tenant_id === tenantId
      ? asString(profiles?.full_name)
      : '';
  const gradeLevels = enrollment?.grade_levels as
    Record<string, unknown> | undefined;
  return {
    admission_number: student.admission_number,
    first_name: asString(student.first_name) || profileName.split(' ')[0] || '',
    last_name:
      asString(student.last_name) ||
      profileName.split(' ').slice(1).join(' ') ||
      '',
    grade_level: asString(gradeLevels?.name, 'N/A'),
    current_status: student.current_status,
    enrollment_date: enrollment?.enrollment_date || null,
  };
}

/**
 * Explicit select allowlist for the student file export: only the columns the
 * flattened output consumes (never SELECT '*', which over-fetches unrelated
 * student PII). The purpose allowlist then narrows the file columns further.
 */
export const STUDENT_FILE_EXPORT_SELECT = `
        admission_number,
        first_name,
        last_name,
        current_status,
        profiles:profiles!students_profile_id_fkey(full_name, tenant_id),
        student_enrollments(
          id,
          tenant_id,
          status,
          deleted_at,
          enrollment_date,
          class_sections:class_sections!student_enrollments_class_section_id_fkey(name, tenant_id),
          grade_levels:grade_levels!student_enrollments_grade_level_id_fkey(name, tenant_id)
        )
      `;
