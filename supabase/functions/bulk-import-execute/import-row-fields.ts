function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Fields advertised by the student CSV template and stored on students. */
export function importedStudentGuardianFields(
  row: Record<string, unknown>,
): {
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  guardian_relationship: string | null;
} {
  return {
    guardian_name: optionalString(row.guardian_name),
    guardian_phone: optionalString(row.guardian_phone),
    guardian_email: optionalString(row.guardian_email),
    guardian_relationship: optionalString(row.guardian_relationship),
  };
}

/**
 * The current mapper emits `department_name`; retain `department` only as a
 * compatibility fallback for older clients that predate the template.
 */
export function importedStaffDepartment(
  row: Record<string, unknown>,
): string | null {
  return optionalString(row.department_name) ?? optionalString(row.department);
}
