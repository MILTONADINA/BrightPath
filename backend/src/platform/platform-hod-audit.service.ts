import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from '../auth/app-roles';
import { holdsLivePlatformOperator } from '../auth/platform-operator-authority.helper';
import { AssignHodDto } from './dto/assign-hod.dto';
import { completePlatformAuditIdScan } from './platform-hod-audit-pagination.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  departmentScopeWhere,
  hodRoleScopeWhere,
  requireHodAuditScope,
} from './platform-hod-audit-scope.helper';
import { assignPlatformHod } from './platform-hod-audit-assignment.helper';

export interface DepartmentOption {
  id: string;
  name: string;
  has_hod: boolean;
}

export interface OrphanedHodRow {
  id: string;
  user_id: string;
  full_name: string;
  email?: string;
  department_id?: string;
}

const HOD_ROLES = ['hod', 'hod_tvet'];

/**
 * Platform-admin HOD-audit surfaces: a self platform-admin role check, the
 * caller-tenant department options (with a has_hod flag), the orphaned-HOD list,
 * and HOD-to-department assignment. Every data query is scoped to the caller's
 * tenant (resolved from the JWT), never a client-supplied tenant id.
 */
@Injectable()
export class PlatformHodAuditService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Whether the caller themself is a live platform operator (INV-AUTHZ-350). */
  async isPlatformAdmin(userId: string): Promise<{ isPlatformAdmin: boolean }> {
    // INV-TRUTH-004: ask the database for the capability itself; filtering a
    // capped role prefix can hide a later platform_admin/super_admin grant.
    const label = await this.prisma.user_roles.findFirst({
      where: {
        user_id: userId,
        tenant_id: null,
        organization_id: null,
        role: {
          in: [APP_ROLES.PLATFORM_ADMIN, 'super_admin'],
          mode: 'insensitive',
        },
      },
      select: { id: true },
    });
    // INV-AUTHZ-350: answer what the platform routes would do.
    return {
      isPlatformAdmin:
        label !== null &&
        (await holdsLivePlatformOperator(this.prisma, userId)),
    };
  }

  /** Departments in the caller's tenant, flagged with whether a HOD is bound. */
  async departments(
    userId: string,
    actorScope?: ActorOrganizationScope,
  ): Promise<DepartmentOption[]> {
    const scope = requireHodAuditScope(actorScope);
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const departments = await completePlatformAuditIdScan((cursorArgs, take) =>
      this.prisma.departments.findMany({
        ...cursorArgs,
        where: { tenant_id: tenantId, ...departmentScopeWhere(scope) },
        select: {
          id: true,
          name: true,
          head_of_department_id: true,
          organization_id: true,
          school_id: true,
          created_at: true,
        },
        orderBy: { id: 'asc' },
        take,
      }),
    );
    if (!departments.length) return [];
    departments.sort((a, b) => a.name.localeCompare(b.name));

    const assignments = await this.prisma.hod_assignments.findMany({
      // prisma-scan-allow-unbounded: bounded by the in:departmentIds set
      where: {
        tenant_id: tenantId,
        department_id: { in: departments.map((d) => d.id) },
        end_date: null,
      },
      select: { department_id: true },
    });
    const withHod = new Set(assignments.map((a) => a.department_id));

    return departments.map((d) => ({
      id: d.id,
      name: d.name,
      has_hod: d.head_of_department_id != null || withHod.has(d.id),
    }));
  }

  /** HOD-role users in the caller's tenant with no active department. */
  async orphanedHods(
    userId: string,
    actorScope?: ActorOrganizationScope,
  ): Promise<OrphanedHodRow[]> {
    const scope = requireHodAuditScope(actorScope);
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];

    const hodRoles = await completePlatformAuditIdScan((cursorArgs, take) =>
      this.prisma.user_roles.findMany({
        ...cursorArgs,
        where: {
          tenant_id: tenantId,
          role: { in: HOD_ROLES },
          ...hodRoleScopeWhere(scope),
        },
        select: { id: true, user_id: true, created_at: true },
        orderBy: { id: 'asc' },
        take,
      }),
    );
    const hodUserIds = [...new Set(hodRoles.map((r) => r.user_id))];
    if (!hodUserIds.length) return [];

    const assigned = await this.prisma.hod_assignments.findMany({
      // prisma-scan-allow-unbounded: bounded by the in:hodUserIds set
      where: {
        tenant_id: tenantId,
        user_id: { in: hodUserIds },
        end_date: null,
      },
      select: { user_id: true },
    });
    const assignedSet = new Set(assigned.map((a) => a.user_id));
    const orphanIds = hodUserIds.filter((id) => !assignedSet.has(id));
    if (!orphanIds.length) return [];

    const profiles = await this.prisma.profiles.findMany({
      // prisma-scan-allow-unbounded: bounded by the in:orphanIds set
      where: {
        id: { in: orphanIds },
        tenant_id: tenantId,
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: scope.organizationIds } }),
      },
      select: { id: true, full_name: true, email: true },
    });
    const profileById = new Map(profiles.map((p) => [p.id, p]));
    const visibleIds = scope.tenantWide
      ? orphanIds
      : profiles.map((profile) => profile.id);

    return visibleIds.map((id) => {
      const profile = profileById.get(id);
      return {
        id,
        user_id: id,
        full_name: profile?.full_name ?? '',
        email: profile?.email ?? undefined,
      };
    });
  }

  /** Bind a HOD-role user to a department in the caller's tenant. */
  async assignHod(
    userId: string,
    dto: AssignHodDto,
    actorScope?: ActorOrganizationScope,
  ): Promise<{ success: boolean }> {
    const tenantId = await this.tenant(userId);
    return assignPlatformHod(this.prisma, tenantId, dto, actorScope);
  }
}
