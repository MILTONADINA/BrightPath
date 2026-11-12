import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { updateActiveStaffAtomically } from './staff-atomic-update.helper';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { assertStaffV1DataClass } from './staff-v1-data-class.helper';
import { assertLegacyStaffPatchAllowed } from './staff-legacy-patch-guard.helper';

/**
 * Build an explicit, allowlisted Prisma update payload from UpdateStaffDto.
 *
 * Only REAL `staff` columns are copied through — no raw DTO spread — and ISO
 * date strings are coerced to Date for the DateTime/Date columns (Prisma
 * rejects bare strings on those). `salary` stays a canonical fixed-point string
 * until Prisma constructs the Decimal, avoiding a binary-float boundary.
 * updated_at is bumped on every write.
 *
 * Feature 17 FR-017: before any payload is built (and so before any write),
 * every present property outside the active release profile's staff-account
 * data class is rejected with 400 STAFF.DATA_CLASS.NOT_ADMITTED. This is the
 * service-layer backstop to the DTO class validator; nothing is silently
 * dropped.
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
  assertStaffV1DataClass('update', dto);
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

export type StaffRecordUpdateArgs = [
  id: string,
  tenantId: string,
  dto: UpdateStaffDto,
  organizationScope?: ActorOrganizationScope,
  actorUserId?: string | null,
];

/**
 * PATCH /staff/:id. The data-class check (inside buildStaffUpdateData) runs
 * before any read or write; the update and its opaque audit fact then commit
 * in one transaction (updateActiveStaffAtomically).
 */
export function updateStaffRecord(
  prisma: PrismaService,
  ...[id, tenantId, dto, organizationScope, actorUserId]: StaffRecordUpdateArgs
) {
  const data = buildStaffUpdateData(dto);
  if (dto.employment_status === 'terminated') {
    throw new BadRequestException(
      'Schedule a staff exit through DELETE /staff/:id; access is fenced at its effective instant',
    );
  }
  // feature-16 C1: closed employment fields go through employment transitions.
  assertLegacyStaffPatchAllowed(dto);
  return updateActiveStaffAtomically(
    prisma,
    id,
    tenantId,
    organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
    data as Prisma.staffUpdateManyMutationInput,
    actorUserId ?? null,
  );
}
