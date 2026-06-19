import { Prisma } from '@prisma/client';

/**
 * Narrow staff projection for the HOD department-staff roster.
 *
 * PII clamp: identity-only fields. NEVER projects salary / bank_account_number
 * / bank_name / bank_branch / national_id / tax_pin / nssf_number /
 * nhif_number / date_of_birth — without an explicit `select` a bare `include`
 * returns EVERY staff scalar to the HOD client. Mirrors StaffByUserService.
 */
export const DEPARTMENT_STAFF_SELECT = {
  id: true,
  user_id: true,
  staff_number: true,
  designation: true,
  department: true,
  employment_status: true,
  profiles: { select: { full_name: true, email: true } },
} satisfies Prisma.staffSelect;
