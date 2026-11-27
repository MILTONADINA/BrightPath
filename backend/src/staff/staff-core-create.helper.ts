import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { AuditService } from '../audit/audit.service';
import { CreateStaffDto } from './dto/create-staff.dto';
import { seatLimitDenial } from '../entitlements/tenant-seat-quota.helper';
import { QuotaCounterKey } from '../entitlements/quota-counter-key';
import { writeEmploymentAudit } from './employment-relationships.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-017 / open question: `staff.hire_date` is NOT NULL but the V1 profile
 * does not collect it, and inventing the creation date would record a made-up
 * HR fact. Until the owner decides (nullable column or an approved source),
 * a create without a hire date is refused before any invitation or write.
 */
export function assertStaffHireDatePresent(dto: CreateStaffDto): void {
  if (typeof dto.hireDate === 'string' && dto.hireDate.trim() !== '') return;
  throw new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'Staff creation without a hire date is not enabled for the active release profile',
  );
}
import {
  commitHeldSeatsInTransaction,
  holdSeatsInTransaction,
} from '../tenancy-lifecycle/quota-reservation.helper';

const STAFF = QuotaCounterKey.MAX_STAFF;

interface CreateStaffDatabaseRowsParams {
  tx: Prisma.TransactionClient;
  /**
   * Retained for the caller's signature only. The hire audit is written on
   * `tx` (atomic with the effect); the fire-and-forget AuditService is unused.
   */
  auditService?: AuditService;
  createStaffDto: CreateStaffDto;
  creatorId: string;
  tenantId: string;
  organizationId: string;
  userId: string;
  staffNumber: string;
  /**
   * A staff seat already held before the provider invite
   * (StaffSeatReservation.holdBeforeInvite). Omitted: the seat is held and
   * committed inside this transaction.
   */
  seatReservationId?: string | null;
}

/**
 * Feature 36 FR-002: fence the staff INSERT with a quota reservation. Either
 * commit the hold taken before the provider invite, or hold one seat now
 * under the tenant row lock. Uses the same in-transaction code as
 * QuotaReservationService.reserveInTransaction / commitInTransaction.
 */
async function fenceStaffSeat(
  tx: Prisma.TransactionClient,
  tenantId: string,
  preHeldId: string | null | undefined,
): Promise<(staffId: string) => Promise<void>> {
  if (preHeldId) {
    return (staffId) =>
      commitHeldSeatsInTransaction(
        tx,
        tenantId,
        STAFF,
        preHeldId,
        `staff:${staffId}`,
      );
  }
  const held = await holdSeatsInTransaction(
    tx,
    tenantId,
    STAFF,
    1,
    `staff-seat-tx:${randomUUID()}`,
    seatLimitDenial(STAFF),
  );
  return (staffId) =>
    commitHeldSeatsInTransaction(
      tx,
      tenantId,
      STAFF,
      held.id,
      `staff:${staffId}`,
      {
        tenantLocked: true,
      },
    );
}

/**
 * Persist the staff-provisioning rows (profile, public user, staff) and the
 * hire audit fact in one transaction. Hiring never writes user_roles: that is
 * the authorization source of truth and changes only through the explicit
 * grant transition (POST /user-roles).
 */
export async function createStaffDatabaseRows({
  tx,
  createStaffDto,
  creatorId,
  tenantId,
  organizationId,
  userId,
  staffNumber,
  seatReservationId,
}: CreateStaffDatabaseRowsParams) {
  const commitSeat = await fenceStaffSeat(tx, tenantId, seatReservationId);
  await tx.profiles.upsert({
    where: { id: userId },
    create: {
      id: userId,
      tenant_id: tenantId,
      school_id: organizationId,
      organization_id: organizationId,
      full_name: createStaffDto.fullName,
      email: createStaffDto.email,
      // profiles.phone is nullable (String?) — store null when omitted.
      phone: createStaffDto.phone ?? null,
      status: 'active',
      created_at: new Date(),
      updated_at: new Date(),
    },
    update: {
      full_name: createStaffDto.fullName,
      phone: createStaffDto.phone ?? null,
      tenant_id: tenantId,
      school_id: organizationId,
      organization_id: organizationId,
    },
  });

  const [firstName, ...lastNameParts] = createStaffDto.fullName
    .trim()
    .split(/\s+/);
  const lastName = lastNameParts.join(' ');
  await tx.public_users.upsert({
    where: { id: userId },
    create: {
      id: userId,
      tenant_id: tenantId,
      email: createStaffDto.email,
      phone: createStaffDto.phone ?? null,
      first_name: firstName,
      last_name: lastName,
      status: 'active',
    },
    update: {
      tenant_id: tenantId,
      email: createStaffDto.email,
      phone: createStaffDto.phone ?? null,
      first_name: firstName,
      last_name: lastName,
      status: 'active',
      deleted_at: null,
      updated_at: new Date(),
    },
  });

  const staff = await tx.staff.create({
    data: {
      user_id: userId,
      // The HR directory renders/searches the profile_id-joined profile.
      profile_id: userId,
      tenant_id: tenantId,
      staff_number: staffNumber,
      employee_type: createStaffDto.employeeType || 'full_time',
      designation: createStaffDto.designation || 'Staff',
      department: createStaffDto.department ?? createStaffDto.departmentId,
      // staff.phone is NOT NULL, unlike profiles.phone.
      phone: createStaffDto.phone ?? '',
      hire_date: new Date(createStaffDto.hireDate as string),
      date_of_birth: createStaffDto.dateOfBirth
        ? new Date(createStaffDto.dateOfBirth)
        : null,
      gender: createStaffDto.gender || 'not_specified',
      employment_status: 'active',
      organization_id: organizationId,
    },
  });
  await commitSeat(staff.id);

  // US-17.2 / BP-EMPLOYMENT-ACCOUNT-BOUNDARY-001: a hire creates NO
  // user_roles row. The requested role is not persisted (no proposal table is
  // approved yet); access is granted only through POST /user-roles.
  // FR-004: the audit fact commits in this transaction and carries opaque
  // identifiers only — no email, name, phone or requested role.
  await writeEmploymentAudit(tx, {
    tenantId,
    organizationId,
    actorId: creatorId,
    action: 'staff.hire',
    resourceType: 'staff',
    resourceId: staff.id,
    changes: { grants_created: 0 },
  });

  return staff;
}
