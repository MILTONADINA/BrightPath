import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';

/**
 * Feature 01 FR-026: a department is headed by the person whose current staff
 * record at that school it names. Read live on every request; no role row,
 * delegation or grant stands in for it.
 */
export function headedDepartmentWhere(
  tenantId: string,
  schoolId: string,
  staffId: string,
): Prisma.departmentsWhereInput {
  return {
    tenant_id: tenantId,
    organization_id: schoolId,
    head_of_department_id: staffId,
    is_active: true,
  };
}

/** Staff states that no longer hold a headship (PROVISIONAL, narrower). */
export const ENDED_EMPLOYMENT = [
  'terminated',
  'resigned',
  'retired',
  'suspended',
];

export async function headStaffId(
  prisma: Pick<PrismaService, 'staff'>,
  tenantId: string,
  schoolId: string,
  userId: string,
): Promise<string | null> {
  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: schoolId,
      user_id: userId,
      deleted_at: null,
      employment_status: { notIn: ENDED_EMPLOYMENT },
    },
    select: { id: true },
  });
  return staff?.id ?? null;
}
