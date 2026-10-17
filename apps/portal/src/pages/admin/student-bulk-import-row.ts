import type { CreateStudentInput } from "@/lib/api/students";

// Extracted from StudentBulkImport.tsx: a module exporting both a component
// and a plain function breaks React Fast Refresh for the whole file
// (react-refresh/only-export-components).
/**
 * Maps a parsed CSV row (documented columns: first_name, last_name, email,
 * date_of_birth, gender, grade_level, class_name) to the backend
 * CreateStudentDto whitelist. admission_number and enrollment_date are required
 * by the DTO but not part of the documented columns, so they are taken from the
 * row when present and otherwise defaulted (admission auto-numbered by row).
 */
export function rowToStudentInput(
  row: Record<string, unknown>,
  index: number,
  tenantDay: string,
): CreateStudentInput {
  const get = (k: string): string => String(row[k] ?? "").trim();
  const gender = get("gender").toLowerCase();
  return {
    first_name: get("first_name"),
    last_name: get("last_name"),
    email: get("email") || undefined,
    date_of_birth: get("date_of_birth"),
    gender: (["male", "female", "other"].includes(gender) ? gender : "other") as
      CreateStudentInput["gender"],
    admission_number:
      get("admission_number") ||
      `IMP-${tenantDay.slice(0, 4)}-${String(index + 1).padStart(4, "0")}`,
    // `students.enrollment_date` is @db.Date. The caller resolves this once
    // from the tenant IANA zone; a pure mapper must never consult UTC/device
    // calendar state for a missing CSV value (INV-TIME-001).
    enrollment_date: get("enrollment_date") || tenantDay,
  };
}
