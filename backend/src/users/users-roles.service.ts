import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { getRoleLevel, APP_ROLES } from '../auth/app-roles';

/**
 * Shape returned to the portal's useRoleHierarchy hook.
 * Mirrors apps/portal/src/lib/api/staff/departments.ts -> UserRole.
 */
export interface UserRoleView {
  role: string;
  tenant_id?: string;
  department_id?: string;
  is_hod?: boolean;
}

/**
 * Roles that intrinsically denote a head-of-department, independent of any
 * row in hod_assignments.
 */
const HOD_ROLES: readonly string[] = [APP_ROLES.HOD, APP_ROLES.HOD_TVET];

/**
 * Self-lookup role helpers for the portal role-hierarchy hook.
 *
 * These read public.user_roles (canonical role rows) and public.hod_assignments
 * (active when end_date IS NULL) to derive the portal's UserRole view and the
 * inverted "max level" the portal's hasMinLevel() expects.
 */
@Injectable()
export class UsersRolesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Build the tenant-isolation `where` for a per-user role lookup.
   *
   * Self-lookups (target === caller) return all of the caller's own role rows,
   * including any global (null-tenant) roles. Lookups of OTHER users are scoped
   * to the caller's tenant so an authenticated user can never read another
   * tenant's role rows by guessing a UUID (the endpoints are @SkipRoles).
   */
  private scopedWhere(
    targetUserId: string,
    callerSub: string,
    callerTenant?: string,
  ) {
    return targetUserId === callerSub
      ? { user_id: targetUserId }
      : { user_id: targetUserId, tenant_id: callerTenant ?? '' };
  }

  /**
   * Load the user's role rows and decorate them with HOD status.
   *
   * is_hod / department_id come from the user's active hod_assignments row (if
   * any). A row whose `role` is itself an HOD role is also treated as is_hod.
   */
  async getUserRoles(
    userId: string,
    callerSub: string,
    callerTenant?: string,
  ): Promise<UserRoleView[]> {
    // SECURITY: the hod_assignments lookup MUST carry the same tenant scope as
    // the role read. A target who is a member of the caller's tenant AND another
    // tenant returns a non-empty roles array (so the map runs), and an unscoped
    // hod query could then surface the OTHER tenant's department_id / is_hod —
    // a cross-tenant leak via the @SkipRoles GET /users/:id/roles path.
    const hodWhere =
      userId === callerSub
        ? { user_id: userId, end_date: null }
        : { user_id: userId, end_date: null, tenant_id: callerTenant ?? '' };
    const [roles, activeHod] = await Promise.all([
      this.prisma.user_roles.findMany({
        where: this.scopedWhere(userId, callerSub, callerTenant),
        select: { role: true, tenant_id: true },
        take: 100,
      }),
      this.prisma.hod_assignments.findFirst({
        where: hodWhere,
        select: { department_id: true },
      }),
    ]);

    const hodDepartmentId = activeHod?.department_id;

    return roles.map((r) => {
      const isHod = !!activeHod || HOD_ROLES.includes(r.role);
      return {
        role: r.role,
        tenant_id: r.tenant_id ?? undefined,
        department_id: isHod ? (hodDepartmentId ?? undefined) : undefined,
        is_hod: isHod,
      };
    });
  }

  /**
   * Compute the portal's "max role level".
   *
   * The backend ROLE_HIERARCHY uses LOWER number = HIGHER privilege, but the
   * portal's hasMinLevel() does `userMaxLevel >= minLevel` (HIGHER = more
   * privileged). So we invert: maxLevel = 100 - min(getRoleLevel over roles),
   * floored at 0. No roles => 0. (e.g. platform_admin level 5 => 95.)
   */
  async getMaxRoleLevel(
    userId: string,
    callerSub: string,
    callerTenant?: string,
  ): Promise<{ maxLevel: number }> {
    const roles = await this.prisma.user_roles.findMany({
      where: this.scopedWhere(userId, callerSub, callerTenant),
      select: { role: true },
      take: 100,
    });

    if (roles.length === 0) {
      return { maxLevel: 0 };
    }

    const minLevel = Math.min(...roles.map((r) => getRoleLevel(r.role)));

    // Invalid roles map to Infinity -> 100 - Infinity = -Infinity -> clamp to 0.
    const maxLevel = Number.isFinite(minLevel)
      ? Math.max(0, 100 - minLevel)
      : 0;

    return { maxLevel };
  }
}
