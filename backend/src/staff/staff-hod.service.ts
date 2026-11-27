import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  DepartmentPreset,
  getDepartmentPresets,
} from './staff-department-presets';
import { loadEligibleHodViews } from './staff-hod-complete-read.helper';
import { HodAssignmentsQueryDto } from './dto/hod-query.dto';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { type ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  hodDepartmentScopeWhere,
  NO_STAFF_ORGANIZATION_SCOPE,
} from './staff-organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/** Portal-facing shape for a HOD assignment row. */
export interface HodAssignmentView {
  id: string;
  tenant_id: string;
  department_id: string;
  department_name?: string;
  staff_id: string;
  staff_name?: string;
  academic_year_id: string;
  start_date: string;
  end_date?: string;
  is_active: boolean;
  created_at: string;
}

/** Portal-facing shape for an eligible-HOD candidate. */
export interface EligibleHodView {
  id: string;
  profile: { id: string; full_name: string; email: string } | null;
  user_roles: Array<{ role: string }>;
}

/**
 * Read-side service for HOD assignments, eligible-HOD candidates, department
 * presets and the tenant institution level. Tenant id is always resolved from
 * the JWT (passed in by the controller) — never from request params.
 */
@Injectable()
export class StaffHodService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolves the caller's tenant: prefer the JWT claim, else profiles lookup. */
  async resolveTenantId(tenantId?: string, userId?: string): Promise<string> {
    if (tenantId) return tenantId;
    requireActorId(userId);
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return requireTenantId(profile?.tenant_id);
  }

  async listAssignments(
    tenantId: string,
    query: HodAssignmentsQueryDto = {},
    organizationScope: ActorOrganizationScope = NO_STAFF_ORGANIZATION_SCOPE,
  ) {
    const limit = Math.min(Math.max(query.limit ?? 100, 1), 100);
    if (!tenantId) {
      return toCursorPage([], limit, 0);
    }
    const where = {
      tenant_id: tenantId,
      ...(query.departmentId ? { department_id: query.departmentId } : {}),
      ...hodDepartmentScopeWhere(organizationScope),
    };
    const [rows, total] = await Promise.all([
      this.prisma.hod_assignments.findMany({
        where,
        include: { departments: { select: { name: true } } },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      }),
      this.prisma.hod_assignments.count({ where }),
    ]);

    const userIds = [...new Set(rows.map((r) => r.user_id))];
    const profiles = userIds.length
      ? await this.prisma.profiles.findMany({
          // prisma-scan-allow-unbounded: bounded by the in:userIds set (rows take:100)
          where: { id: { in: userIds }, tenant_id: tenantId },
          select: { id: true, full_name: true },
        })
      : [];
    const nameByUser = new Map(profiles.map((p) => [p.id, p.full_name ?? '']));

    const mapped: HodAssignmentView[] = rows.map((r) => ({
      id: r.id,
      tenant_id: r.tenant_id,
      department_id: r.department_id,
      department_name: r.departments?.name,
      staff_id: r.user_id,
      staff_name: nameByUser.get(r.user_id) || undefined,
      academic_year_id: '',
      start_date: r.start_date.toISOString(),
      end_date: r.end_date ? r.end_date.toISOString() : undefined,
      is_active: !r.end_date,
      created_at: (r.created_at ?? r.start_date).toISOString(),
    }));
    return toCursorPage(mapped, limit, total);
  }

  /** Count assignments whose staff/user profile no longer exists (orphaned). */
  async orphanedCount(
    tenantId: string,
    organizationScope: ActorOrganizationScope = NO_STAFF_ORGANIZATION_SCOPE,
  ): Promise<{ count: number }> {
    if (!tenantId) return { count: 0 };
    const rows = await this.prisma.hod_assignments.findMany({
      // prisma-scan-allow-unbounded: per-tenant HOD assignments (small bounded set, one per department)
      where: {
        tenant_id: tenantId,
        ...hodDepartmentScopeWhere(organizationScope),
      },
      select: { user_id: true },
    });
    if (!rows.length) return { count: 0 };
    const userIds = [...new Set(rows.map((r) => r.user_id))];
    const existing = await this.prisma.profiles.findMany({
      // prisma-scan-allow-unbounded: bounded by the in:userIds set
      where: { id: { in: userIds }, tenant_id: tenantId },
      select: { id: true },
    });
    const existingSet = new Set(existing.map((p) => p.id));
    const count = rows.filter((r) => !existingSet.has(r.user_id)).length;
    return { count };
  }

  async eligibleHod(
    tenantId: string,
    schoolId?: string,
    organizationScope: ActorOrganizationScope = NO_STAFF_ORGANIZATION_SCOPE,
  ): Promise<EligibleHodView[]> {
    if (!tenantId) return [];
    return loadEligibleHodViews(
      this.prisma,
      tenantId,
      schoolId,
      organizationScope,
    );
  }

  departmentPresets(level?: string): DepartmentPreset[] {
    return getDepartmentPresets(level);
  }

  /** Resolve the tenant's institution level from its organization `type`. */
  async institutionLevel(
    tenantId: string,
    organizationScope: ActorOrganizationScope = NO_STAFF_ORGANIZATION_SCOPE,
  ): Promise<{ level: string | null }> {
    if (!tenantId) return { level: null };
    const org = await this.prisma.organizations.findFirst({
      where: {
        tenant_id: tenantId,
        // `organizations` has no organization_id column: the school IS the row.
        ...(organizationScope.tenantWide
          ? {}
          : { id: { in: organizationScope.organizationIds } }),
      },
      select: { type: true },
    });
    return { level: org?.type ?? null };
  }
}
