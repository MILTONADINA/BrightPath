import { Prisma } from '@prisma/client';

/**
 * Narrow staff projection for timetable joins served to STUDENT/TEACHER
 * callers. NEVER projects PII/financial fields (salary, national_id, bank_*,
 * tax_pin, nssf, nhif, tsc, date_of_birth, address, emergency_*). Only the
 * teacher identity fields a timetable cell renders. Mirrors the safe
 * projection in StaffByUserService.
 */
export const STAFF_IDENTITY_SELECT = {
  id: true,
  user_id: true,
  staff_number: true,
  designation: true,
  profiles: { select: { full_name: true } },
} satisfies Prisma.staffSelect;
