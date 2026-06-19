import { Prisma } from '@prisma/client';

/**
 * Narrow class-teacher (staff) projection. The class lists are read by
 * STUDENT/TEACHER callers, so NEVER project the full staff row (salary,
 * national_id, bank fields, tax_pin, nssf, nhif, tsc, date_of_birth, address,
 * emergency contacts) — only the identity fields the class card renders.
 * Mirrors StaffByUserService's safe projection.
 */
export const CLASS_TEACHER_SELECT = {
  id: true,
  staff_number: true,
  designation: true,
  profiles: { select: { full_name: true } },
} satisfies Prisma.staffSelect;

/** Spreadable include arg for the class-teacher relation. */
export const CLASS_TEACHER = { select: CLASS_TEACHER_SELECT };

/**
 * Standard class include for list/detail reads: grade level + academic year +
 * the PII-clamped class teacher. Keeps the leak fix in one place.
 */
export const CLASS_WITH_TEACHER_INCLUDE = {
  grade_levels: true,
  academic_years: true,
  staff: CLASS_TEACHER,
} satisfies Prisma.classesInclude;
