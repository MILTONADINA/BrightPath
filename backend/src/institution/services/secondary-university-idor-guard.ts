import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { validateParentChildAccess } from '../../common/guards/parent-child.guard';
import { LEARNER_ROLES } from '../../auth/role-sets';

// Cross-tenant FK guard for KCPE prep modules: module_id is client-supplied and
// the Prisma DB role bypasses RLS, so confirm the module is the caller's before
// writing a progress row against it. Otherwise getProgress's
// include:{kcpe_prep_modules} would leak a foreign tenant's module definition.
// 404 on miss (no cross-tenant existence oracle).
export async function assertModuleInTenant(
  prisma: PrismaService,
  tenantId: string,
  moduleId: string,
): Promise<void> {
  const found = await prisma.kcpe_prep_modules.findFirst({
    where: { id: moduleId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!found) throw new NotFoundException('Module not found');
}

// A caller holding only parent/student-tier roles (LEARNER_ROLES) may
// reach only their own / their child's records. Any staff role flips this off.
export function isParentOrStudentOnly(roles: string[]): boolean {
  if (roles.length === 0) return false;
  return roles.every((r) => LEARNER_ROLES.has(r));
}

// Route controllers thread RolesGuard's filtered authorizedRoles as an explicit
// override so unrelated assigned roles cannot widen access. Legacy/internal
// callers that omit the override resolve tenant-scoped roles from user_roles.
// Empty roles ⇒ non-restricted (staff/internal): the guard no-ops. A real
// STUDENT/PARENT always has a tenant user_roles row (RolesGuard authorizes the
// route from the same table), so the IDOR check fires for them.
export async function resolveRestrictedRoles(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  override?: string[],
): Promise<string[]> {
  if (override && override.length > 0) return override;
  const rows = await prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: INV-TRUTH-004 requires every capability
    // before classifying the caller; DISTINCT bounds by the finite role
    // catalogue.
    where: { user_id: userId, tenant_id: tenantId },
    // INV-TENANCY-002: a capability and the school it applies to MUST come from
    // the same role row, so the projection carries both halves of that pair and
    // dedupes on the pair. A role-only projection could not tell a school-A
    // grant from a tenant-wide one (organization_id IS NULL); flattening to
    // `role` is safe only because the pair is what was read.
    select: { role: true, organization_id: true },
    distinct: ['role', 'organization_id'],
  });
  return rows.map((row) => row.role);
}

// Mass-assignment guard for the admissions DECISION field. `status` is authored
// by staff/counselors, not the applying student: a parent/student-only caller is
// forced to 'pending' on create regardless of what they sent; staff may set any
// (DTO-validated) status. Use on the create path where 'pending' is the default.
export function decisionStatus(
  roles: string[],
  requested: string | undefined,
): string {
  // FR-009.a: no role is not staff.
  if (roles.length === 0 || isParentOrStudentOnly(roles)) return 'pending';
  return requested ?? 'pending';
}

// Build the update payload for a university application. A parent/student-only
// caller may edit notes but NOT the admissions decision `status` (only staff/
// counselors author it), so omit `status` from their patch entirely.
export function decisionUpdatePatch(
  roles: string[],
  data: { status?: string; notes?: string },
): { status?: string; notes?: string } {
  const patch: { status?: string; notes?: string } = { notes: data.notes };
  if (roles.length > 0 && !isParentOrStudentOnly(roles))
    patch.status = data.status;
  return patch;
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
  if (!studentId) return;
  // FR-009.a: no role goes to the parent and child check, which refuses it.
  if (roles.length > 0 && !isParentOrStudentOnly(roles)) return;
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
