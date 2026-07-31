import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

type NullableStaffIdUpdate = string | null | { set?: string | null };

export interface DormitoryWardenFields {
  warden_id?: NullableStaffIdUpdate;
  assistant_warden_id?: NullableStaffIdUpdate;
}

function assignedStaffId(value: NullableStaffIdUpdate | undefined) {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') return value.set;
  return value;
}

/**
 * Validate client-supplied dormitory staff FKs against the caller's tenant.
 * Prisma's backend role bypasses RLS, so the database FK alone accepts a live
 * row from any tenant. Null remains a valid explicit update that clears either
 * assignment.
 */
export async function assertDormitoryWardensInTenant(
  prisma: PrismaService,
  tenantId: string,
  fields: DormitoryWardenFields,
): Promise<void> {
  const assignments = [
    {
      id: assignedStaffId(fields.warden_id),
      missingMessage: 'Dormitory warden not found',
    },
    {
      id: assignedStaffId(fields.assistant_warden_id),
      missingMessage: 'Assistant dormitory warden not found',
    },
  ];

  await Promise.all(
    assignments.map(async ({ id, missingMessage }) => {
      if (id === null || id === undefined) return;
      const staff = await prisma.staff.findFirst({
        where: { id, tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      });
      if (!staff) throw new NotFoundException(missingMessage);
    }),
  );
}
