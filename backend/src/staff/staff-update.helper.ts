import { Prisma } from '@prisma/client';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { refuseMonitoringFields } from './dto/work-and-leave.dto';

/**
 * Build an explicit, allowlisted Prisma update payload from UpdateStaffDto.
 *
 * Only REAL `staff` columns are copied through — no raw DTO spread — and ISO
 * date strings are coerced to Date for the DateTime/Date columns (Prisma
 * rejects bare strings on those). `salary` is a Decimal column; Prisma accepts
 * a number for it. updated_at is bumped on every write.
 */

// String/Decimal columns copied verbatim when present.
const SCALAR_KEYS = [
  'designation',
  'employee_type',
  'department',
  'gender',
  'national_id',
  'phone',
  'phone_secondary',
  'address',
  'emergency_contact_name',
  'emergency_contact_phone',
  'emergency_contact_relationship',
  'employment_status',
  'termination_reason',
  'tsc_number',
  'bank_name',
  'bank_account_number',
  'bank_branch',
  'tax_pin',
  'nssf_number',
  'nhif_number',
  'salary',
] as const satisfies readonly (keyof UpdateStaffDto)[];

// ISO-date-string columns coerced to Date.
const DATE_KEYS = [
  'date_of_birth',
  'hire_date',
  'probation_end_date',
  'contract_end_date',
  'resignation_date',
  'termination_date',
] as const satisfies readonly (keyof UpdateStaffDto)[];

export function buildStaffUpdateData(
  dto: UpdateStaffDto,
): Prisma.staffUpdateInput {
  // FR-008/009: no location or raw biometric material in a general staff record.
  refuseMonitoringFields(dto);
  const data: Prisma.staffUpdateInput = { updated_at: new Date() };
  const sink = data as Record<string, unknown>;

  for (const key of SCALAR_KEYS) {
    if (dto[key] !== undefined) sink[key] = dto[key];
  }
  for (const key of DATE_KEYS) {
    const value = dto[key];
    if (value !== undefined) sink[key] = new Date(value);
  }

  return data;
}
