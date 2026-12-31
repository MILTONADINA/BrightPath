import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  universityOrganizationWhere,
  type UniversityAuthorizationContext,
} from './university-authorization-context.helper';

/** The most rows one staff record holds, so no bounded reader loses one. */
export const STAFF_RECORD_BOUND = 100;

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
export async function lockStaffRecord(
  tx: Prisma.TransactionClient,
  tenantId: string,
  staffId: string,
) {
  await tx.$queryRaw`SELECT id FROM staff WHERE id = ${staffId}::uuid AND tenant_id = ${tenantId}::uuid FOR UPDATE`;
}
