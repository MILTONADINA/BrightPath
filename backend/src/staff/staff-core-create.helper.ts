import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { CreateStaffDto } from './dto/create-staff.dto';
import { seatLimitDenial } from '../entitlements/tenant-seat-quota.helper';
import { QuotaCounterKey } from '../entitlements/quota-counter-key';
import {
  commitHeldSeatsInTransaction,
  holdSeatsInTransaction,
} from '../tenancy-lifecycle/quota-reservation.helper';

const STAFF = QuotaCounterKey.MAX_STAFF;

interface CreateStaffDatabaseRowsParams {
  tx: Prisma.TransactionClient;
  auditService: AuditService;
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
      commitHeldSeatsInTransaction(tx, tenantId, STAFF, preHeldId, `staff:${staffId}`);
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
    commitHeldSeatsInTransaction(tx, tenantId, STAFF, held.id, `staff:${staffId}`, {
      tenantLocked: true,
    });
}

/**
 * Persist every authoritative staff-provisioning row in one transaction.
 * Supabase metadata is only invitation UX; user_roles is the authorization
 * source of truth and must commit or roll back with the profile/staff rows.
 */
export async function createStaffDatabaseRows({
  tx,
  auditService,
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
      hire_date: new Date(createStaffDto.hireDate),
      date_of_birth: createStaffDto.dateOfBirth
        ? new Date(createStaffDto.dateOfBirth)
        : null,
      gender: createStaffDto.gender || 'not_specified',
      employment_status: 'active',
      organization_id: organizationId,
    },
  });
  await commitSeat(staff.id);

  await tx.user_roles.create({
    data: {
      user_id: userId,
      tenant_id: tenantId,
      organization_id: organizationId,
      role: createStaffDto.role,
    },
  });

  auditService.log({
    tenantId,
    userId: creatorId,
    action: 'CREATE',
    resourceType: 'Staff',
    resourceId: staff.id,
    changes: {
      email: createStaffDto.email,
      staffNumber,
      designation: createStaffDto.designation,
      role: createStaffDto.role,
    },
  });

  return staff;
}
