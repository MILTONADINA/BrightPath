import {
  Injectable,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeRole, APP_ROLES } from '../auth/app-roles';
import {
  assertRoleTargetInTenant,
  resolveRoleForMutation,
} from '../auth/role-mutation-policy';
import {
  replaceUserRoleSet,
  UserAccountProfilePatch,
} from './user-role-set-replacement.helper';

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

  /** List a user's role rows within the caller's tenant. */
  async listRoles(userId: string, tenantId?: string) {
    const tenant = this.assertTenant(tenantId);
    return this.prisma.user_roles.findMany({
      where: { user_id: userId, tenant_id: tenant },
      select: { id: true, role: true, tenant_id: true },
      take: 100,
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
  ) {
    const tenant = this.assertTenant(tenantId);
    const requestedRole = this.assertValidRole(role);
    await assertRoleTargetInTenant(this.prisma, tenant, userId);
    // R20-05: the actor may not grant a role more privileged than their own.
    const normalized = await resolveRoleForMutation(
      this.prisma,
      tenant,
      actorUserId ?? '',
      requestedRole,
    );

    const existing = await this.prisma.user_roles.findFirst({
      where: {
        user_id: userId,
        tenant_id: tenant,
        organization_id: null,
        role: normalized,
      },
      select: { id: true, role: true, tenant_id: true },
    });
    if (existing) {
      return existing;
    }

    return this.prisma.user_roles.create({
      data: { user_id: userId, tenant_id: tenant, role: normalized },
      select: { id: true, role: true, tenant_id: true },
    });
  }

  /**
   * Replace the full set of a user's roles within the caller's tenant.
   * Inserts roles that are newly desired and removes ones no longer present.
   */
  async setRoles(
    userId: string,
    roles: string[],
    tenantId?: string,
    actorUserId?: string,
  ) {
    const tenant = this.assertTenant(tenantId);
    const desired = Array.from(
      new Set(roles.map((r) => this.assertValidRole(r))),
    );
    const result = await replaceUserRoleSet({
      prisma: this.prisma,
      tenantId: tenant,
      userId,
      actorUserId: actorUserId ?? '',
      desired,
    });
    return result.roles;
  }

  async updateUserAccount(
    userId: string,
    roles: string[],
    profile: UserAccountProfilePatch,
    tenantId?: string,
    actorUserId?: string,
  ) {
    const tenant = this.assertTenant(tenantId);
    const desired = [
      ...new Set(roles.map((role) => this.assertValidRole(role))),
    ];
    return replaceUserRoleSet({
      prisma: this.prisma,
      tenantId: tenant,
      userId,
      actorUserId: actorUserId ?? '',
      desired,
      profile,
    });
  }
}
