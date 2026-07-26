import { PrismaService } from '../prisma/prisma.service';

export async function getDepartmentStats(
  prisma: PrismaService,
  departmentId: string,
  tenantId: string,
) {
  // Staff count via the staff_departments join table (tenant-scoped)
  const staffCount = await prisma.staff_departments.count({
    where: {
      department_id: departmentId,
      tenant_id: tenantId,
      left_at: null, // Only active members
    },
  });

  // Also check staff.department legacy field
  const legacyStaffCount = await prisma.staff.count({
    where: {
      department: departmentId,
      tenant_id: tenantId,
      deleted_at: null,
    },
  });

  // HOD assignments count
  const hodCount = await prisma.hod_assignments.count({
    where: { department_id: departmentId, tenant_id: tenantId },
  });

  // Active delegations count (exclude revoked + time-expired rows)
  const delegationCount = await prisma.department_delegations.count({
    where: {
      department_id: departmentId,
      tenant_id: tenantId,
      is_active: true,
      OR: [{ end_date: null }, { end_date: { gt: new Date() } }],
    },
  });

  return {
    staffCount: staffCount + legacyStaffCount,
    hodCount,
    delegationCount,
    // coursesCount + assessment counts need a department_id FK (absent in schema) → 0
    coursesCount: 0,
    activeAssessments: 0,
    pendingGrades: 0,
    passRate: 0,
  };
}
