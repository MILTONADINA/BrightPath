import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { SUPERVISOR_QUALIFICATION_MANAGE } from './research-staff-records.capabilities';
import type { Prisma } from '@prisma/client';
import {
  universityOrganizationWhere,
  type UniversityAuthorizationContext,
} from './university-authorization-context.helper';

/** The most rows one staff record holds, so no bounded reader loses one. */
export const STAFF_RECORD_BOUND = 100;

export function linkedStaff(
  staff: { user_id: string; profile_id: string | null },
  actor: string,
) {
  return [staff.user_id, staff.profile_id].some(
    (id) => id?.toLowerCase() === actor.toLowerCase(),
  );
}

/**
 * The staff record inside the caller's tenant and the schools the grant door
 * admitted. Another school's or tenant's record answers like an unknown one.
 */
export async function requireStaffInHeldSchool(
  db: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  staffId: string,
) {
  const staff = await db.staff.findFirst({
    where: {
      id: staffId,
      tenant_id: context.tenantId,
      deleted_at: null,
      ...universityOrganizationWhere(context),
    },
    select: {
      id: true,
      organization_id: true,
      user_id: true,
      profile_id: true,
    },
  });
  if (!staff) throw new NotFoundException('Staff member not found');
  return staff;
}

/** Serializes the writers of one staff record's rows. */
export async function lockGrantedStaff(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  staffId: string,
) {
  const before = await requireStaffInHeldSchool(tx, context, staffId);
  await tx.$queryRaw`SELECT id FROM staff WHERE id = ${staffId}::uuid AND tenant_id = ${context.tenantId}::uuid AND organization_id = ${before.organization_id}::uuid FOR UPDATE`;
  const staff = await requireStaffInHeldSchool(tx, context, staffId);
  if (
    before.organization_id !== staff.organization_id ||
    context.impersonated ||
    !(await holdsCapability(
      context.tenantId,
      staff.organization_id,
      SUPERVISOR_QUALIFICATION_MANAGE,
      context.userId,
      new Date(),
      tx,
      context.secondFactorVerified,
    ))
  ) {
    throw new ForbiddenException('Current school authority required');
  }
  return staff;
}
