import { ForbiddenException, Injectable } from '@nestjs/common';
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
   * These @SkipRoles endpoints are self-service only. The self read includes
   * the caller's active tenant plus global (null-tenant) roles, never roles from
   * another tenant. Arbitrary-user role inspection already has admin-gated
   * endpoints elsewhere; exposing it here leaked authority/HOD metadata.
   */
  private scopedWhere(
    targetUserId: string,
    callerSub: string,
    callerTenant?: string,
  ) {
    if (targetUserId !== callerSub) {
      throw new ForbiddenException('Role lookup is limited to your own user');
    }
    return callerTenant
      ? {
          user_id: targetUserId,
          OR: [{ tenant_id: callerTenant }, { tenant_id: null }],
        }
      : { user_id: targetUserId, tenant_id: null };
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
    const roleWhere = this.scopedWhere(userId, callerSub, callerTenant);
    const hodWhere = {
      user_id: userId,
      end_date: null,
      // HOD assignments are tenant memberships, never global. An absent tenant
      // therefore uses an unmatchable UUID-shaped sentinel and returns none.
      tenant_id: callerTenant ?? '00000000-0000-0000-0000-000000000000',
    };
    const [roles, activeHod] = await Promise.all([
      this.prisma.user_roles.findMany({
        // prisma-scan-allow-unbounded: INV-TRUTH-004 requires the complete
        // self-role response; DISTINCT bounds it by role catalogue x tenant scope.
        where: roleWhere,
        select: { role: true, tenant_id: true },
        distinct: ['role', 'tenant_id'],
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
      // prisma-scan-allow-unbounded: INV-TRUTH-004 requires every distinct role
      // before taking the most-privileged level; duplicate school rows collapse.
      where: this.scopedWhere(userId, callerSub, callerTenant),
      select: { role: true },
      distinct: ['role'],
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
