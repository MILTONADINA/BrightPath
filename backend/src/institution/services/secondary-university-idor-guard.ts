import { PrismaService } from '../../prisma/prisma.service';
import { validateParentChildAccess } from '../../common/guards/parent-child.guard';
import { ROLE_HIERARCHY } from '../../auth/app-roles';

// A caller holding only parent/student-tier roles (hierarchy level >= 80) may
// reach only their own / their child's records. Any staff role flips this off.
export function isParentOrStudentOnly(roles: string[]): boolean {
  if (roles.length === 0) return false;
  return roles.every((r) => (ROLE_HIERARCHY[r] ?? -1) >= 80);
}

// The controller does not thread req.userRoles into the read/write services, so
// the horizontal-IDOR guard resolves the caller's roles itself from user_roles
// (tenant-scoped). An explicit override short-circuits the lookup. Empty roles
// ⇒ non-restricted (staff/internal): the guard no-ops. A real STUDENT/PARENT
// always has a tenant user_roles row (RolesGuard authorizes the route from the
// same table), so the IDOR check fires for them.
export async function resolveRestrictedRoles(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  override?: string[],
): Promise<string[]> {
  if (override && override.length > 0) return override;
  const rows = await prisma.user_roles.findMany({
    where: { user_id: userId, tenant_id: tenantId },
    select: { role: true },
    take: 100,
  });
  return rows.map((r) => r.role);
}

// Horizontal IDOR guard for per-student institution records: a STUDENT/PARENT
// caller may only touch their own / their child's record (named by studentId);
// staff short-circuit inside validateParentChildAccess. No-ops when no
// studentId is resolvable (nothing to scope).
export async function assertOwnStudentScope(
  prisma: PrismaService,
  userId: string,
  studentId: string | null | undefined,
  roles: string[],
  tenantId: string,
): Promise<void> {
  if (!isParentOrStudentOnly(roles) || !studentId) return;
  await validateParentChildAccess(prisma, userId, studentId, roles, tenantId);
}

// One-shot horizontal-IDOR guard that resolves the caller's roles itself before
// scoping — for controllers that don't thread req.userRoles into the service.
// No-ops for staff/internal callers; a STUDENT/PARENT may only touch their own /
// their child's record.
export async function assertOwnStudentScopeResolving(
  prisma: PrismaService,
  userId: string,
  studentId: string | null | undefined,
  tenantId: string,
  rolesOverride?: string[],
): Promise<void> {
  const roles = await resolveRestrictedRoles(
    prisma,
    userId,
    tenantId,
    rolesOverride,
  );
  await assertOwnStudentScope(prisma, userId, studentId, roles, tenantId);
}
