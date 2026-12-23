import {
  Injectable,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireActorId } from '../common/require-actor-id';
import { normalizeRole, APP_ROLES } from '../auth/app-roles';
import { scopeFromRoleRows } from '../common/organization-scope.helper';
import { roleRowWriteScopeWhere } from '../auth/role-grant-scope.helper';
import { assignRoleInActorScope } from './user-role-grant.helper';
import {
  replaceUserRoleSet,
  UserAccountProfilePatch,
} from './user-role-set-replacement.helper';
import { resolveUserRoleAdminRows } from './user-role-admin-authority.helper';

/**
 * Tenant-scoped role-mutation helpers for the admin user/role management UI.
 *
 * Reads/writes public.user_roles. The caller's tenant_id (from the JWT) is the
 * ONLY tenant ever written, and is required on the `where` of every mutation so
 * an admin can never assign or read another tenant's role rows by guessing a
 * UUID. Role strings are validated against the canonical APP_ROLES list.
 *
 * R20-05: every WRITE also enforces the role ceiling via assertInviterCanGrant
 * (the same guard the invitation path uses, R18-11). The @Roles gate only
 * decides who may CALL these endpoints, not which role they may GRANT — without
 * this an ADMIN/PRINCIPAL could insert an `owner`/`platform_admin` user_roles
 * row directly (vertical privilege escalation). The actor's own roles are
 * resolved tenant-scoped from `actorUserId`; the Prisma DB role bypasses RLS so
 * there is no DB-layer backstop.
 *
 * R30-04: the ceiling is symmetric — it gates the REVOKE direction too. A lower
 * tier actor may only remove a role they could themselves grant, so a tenant
 * ADMIN/PRINCIPAL can no longer strip an `owner`/`platform_admin` role (denial
 * of authority / privilege-reduction lock-out).
 */
@Injectable()
export class UsersRolesAdminService {
  constructor(private readonly prisma: PrismaService) {}

  private assertTenant(tenantId?: string): string {
    if (!tenantId) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    return tenantId;
  }

  private assertValidRole(role: string): string {
    const normalized = normalizeRole(role);
    if (!normalized) {
      throw new BadRequestException(`Invalid role: ${role}`);
    }
    return normalized;
  }

  /** List the role identifiers that can be assigned across the platform. */
  listAssignableRoles(): { role: string }[] {
    const roles = Object.values(APP_ROLES).reduce<string[]>((result, role) => {
      const normalized = normalizeRole(role);
      if (normalized) result.push(normalized);
      return result;
    }, []);
    return [...new Set(roles)].map((role) => ({ role }));
  }

  /**
   * List a user's role rows within the caller's tenant.
   *
   * INV-TENANCY-002: `organization_id` is part of the answer — without it a
   * tenant-wide grant is indistinguishable from a school-scoped one, and the
   * returned ids are exactly the roleContextIds the PATCH/DELETE role-context
   * routes accept. When the caller is known, the listing is further narrowed to
   * the schools their own role rows cover.
   */
  async listRoles(userId: string, tenantId?: string, actorUserId?: string) {
    const tenant = this.assertTenant(tenantId);
    // INV-TENANCY-002: a NULL-organization row is tenant-wide authority, which
    // a school-scoped actor does not hold, so it is excluded from their view.
    const scopeWhere = actorUserId
      ? roleRowWriteScopeWhere(
          scopeFromRoleRows(
            await resolveUserRoleAdminRows(this.prisma, tenant, actorUserId),
          ),
        )
      : {};
    return this.prisma.user_roles.findMany({
      // prisma-scan-allow-unbounded: one user's finite role universe; a prefix
      // is not a truthful authorization inventory.
      where: { user_id: userId, tenant_id: tenant, ...scopeWhere },
      select: {
        id: true,
        role: true,
        tenant_id: true,
        organization_id: true,
      },
    });
  }

  /**
   * Assign a single role (idempotent — duplicate (user,tenant,org,role) is a
   * no-op thanks to the unique constraint, so a re-import never errors).
   */
  async assignRole(
    userId: string,
    role: string,
    tenantId?: string,
    actorUserId?: string,
    organizationId?: string,
  ) {
    const tenant = this.assertTenant(tenantId);
    const requestedRole = this.assertValidRole(role);
    return assignRoleInActorScope(this.prisma, {
      tenantId: tenant,
      targetUserId: userId,
      requestedRole,
      actorUserId: requireActorId(actorUserId),
      organizationId,
    });
  }

  private canonicalRoleSet(roles: string[]): string[] {
    return [...new Set(roles.map((role) => this.assertValidRole(role)))];
  }

  /**
   * Replace the full set of a user's roles within the caller's tenant.
   * Inserts roles that are newly desired and removes ones no longer present.
   * `expectedRoles` is the set the caller read (BM-064).
   */
  async setRoles(
    userId: string,
    roles: string[],
    tenantId: string | undefined,
    actorUserId: string | undefined,
    organizationId: string | undefined,
    expectedRoles: string[],
  ) {
    const tenant = this.assertTenant(tenantId);
    const result = await replaceUserRoleSet({
      prisma: this.prisma,
      tenantId: tenant,
      userId,
      actorUserId: requireActorId(actorUserId),
      desired: this.canonicalRoleSet(roles),
      expected: this.canonicalRoleSet(expectedRoles),
      organizationId,
    });
    return result.roles;
  }

  async updateUserAccount(
    userId: string,
    roles: string[],
    profile: UserAccountProfilePatch,
    tenantId: string | undefined,
    actorUserId: string | undefined,
    organizationId: string | undefined,
    expectedRoles: string[],
  ) {
    const tenant = this.assertTenant(tenantId);
    return replaceUserRoleSet({
      prisma: this.prisma,
      tenantId: tenant,
      userId,
      actorUserId: requireActorId(actorUserId),
      desired: this.canonicalRoleSet(roles),
      expected: this.canonicalRoleSet(expectedRoles),
      organizationId,
      profile,
    });
  }
}
