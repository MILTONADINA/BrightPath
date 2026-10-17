import { Prisma } from '@prisma/client';
import { UpdateStaffDto } from './dto/update-staff.dto';
import {
  WL_CODES,
  WL_HR_FLAG,
  WorkLeaveException,
  refuseMonitoringFields,
} from './dto/work-and-leave.dto';

/**
 * Build an explicit, allowlisted Prisma update payload from UpdateStaffDto.
 *
 * Only REAL `staff` columns are copied through — no raw DTO spread — and ISO
 * date strings are coerced to Date for the DateTime/Date columns (Prisma
 * rejects bare strings on those). `salary` stays a canonical fixed-point string
 * until Prisma constructs the Decimal, avoiding a binary-float boundary.
 * updated_at is bumped on every write.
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

/**
 * FR-001 (BP-EMPLOYMENT-CHANGE-001): once a tenant admits the work and leave
 * family, compensation is an effective-dated version with a reason, a base
 * version and a compare-and-swap, never an overwritten field. The generic staff
 * PATCH therefore refuses `salary` for such a tenant and points at
 * POST /staff/{id}/employment-terms.
 *
 * Expand step, not the contract step: while the family is absent for a tenant
 * (the whole feature is disabled in release 1) the legacy portal form still
 * sends `salary`, and refusing it unconditionally would break that live flow.
 * The contract step removes `salary` from UpdateStaffDto and this check with it
 * once the portal stops sending it. A flag store that cannot answer is treated
 * as "may be admitted": the write is refused (503), never allowed by default.
 * The flag is read only when the request actually carries a salary.
 */
export async function refuseInPlaceCompensation(
  flags: { isEnabled(key: string, tenantId?: string): Promise<boolean> },
  tenantId: string,
  dto: Pick<UpdateStaffDto, 'salary'>,
): Promise<void> {
  if (dto.salary === undefined) return;
  let admitted: boolean;
  try {
    admitted = await flags.isEnabled(WL_HR_FLAG, tenantId);
  } catch {
    throw new WorkLeaveException(
      WL_CODES.AUTHORITY_UNAVAILABLE,
      503,
      'This operation is temporarily unavailable.',
    );
  }
  if (admitted) {
    throw new WorkLeaveException(
      WL_CODES.COMPENSATION_VERSIONED,
      400,
      'Compensation is an effective-dated version: change it with POST /staff/{id}/employment-terms.',
      { route: 'POST /staff/{id}/employment-terms' },
    );
  }
}
