import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  DepartmentPreset,
  getDepartmentPresets,
} from './staff-department-presets';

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
    if (!userId) return '';
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? '';
  }

  async listAssignments(
    tenantId: string,
    departmentId?: string,
  ): Promise<HodAssignmentView[]> {
    if (!tenantId) return [];
    const rows = await this.prisma.hod_assignments.findMany({
      where: {
        tenant_id: tenantId,
        ...(departmentId ? { department_id: departmentId } : {}),
      },
      include: { departments: { select: { name: true } } },
      orderBy: { created_at: 'desc' },
      take: 100,
    });

    const userIds = [...new Set(rows.map((r) => r.user_id))];
    const profiles = userIds.length
      ? await this.prisma.profiles.findMany({
          // prisma-scan-allow-unbounded: bounded by the in:userIds set (rows take:100)
          where: { id: { in: userIds } },
          select: { id: true, full_name: true },
        })
      : [];
    const nameByUser = new Map(profiles.map((p) => [p.id, p.full_name ?? '']));

    return rows.map((r) => ({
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
  }

  /** Count assignments whose staff/user profile no longer exists (orphaned). */
  async orphanedCount(tenantId: string): Promise<{ count: number }> {
    if (!tenantId) return { count: 0 };
    const rows = await this.prisma.hod_assignments.findMany({
      // prisma-scan-allow-unbounded: per-tenant HOD assignments (small bounded set, one per department)
      where: { tenant_id: tenantId },
      select: { user_id: true },
    });
    if (!rows.length) return { count: 0 };
    const userIds = [...new Set(rows.map((r) => r.user_id))];
    const existing = await this.prisma.profiles.findMany({
      // prisma-scan-allow-unbounded: bounded by the in:userIds set
      where: { id: { in: userIds } },
      select: { id: true },
    });
    const existingSet = new Set(existing.map((p) => p.id));
    const count = rows.filter((r) => !existingSet.has(r.user_id)).length;
    return { count };
  }

  async eligibleHod(
    tenantId: string,
    schoolId?: string,
  ): Promise<EligibleHodView[]> {
    if (!tenantId) return [];
    const staff = await this.prisma.staff.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        employment_status: 'active',
        ...(schoolId ? { organization_id: schoolId } : {}),
      },
      include: {
        profiles: { select: { id: true, full_name: true, email: true } },
      },
      take: 100,
    });

    const userIds = staff.map((s) => s.user_id);
    const roles = userIds.length
      ? await this.prisma.user_roles.findMany({
          // prisma-scan-allow-unbounded: bounded by the in:userIds set (staff take:100)
          where: { user_id: { in: userIds }, tenant_id: tenantId },
          select: { user_id: true, role: true },
        })
      : [];
    const rolesByUser = new Map<string, Array<{ role: string }>>();
    for (const r of roles) {
      const list = rolesByUser.get(r.user_id) ?? [];
      list.push({ role: r.role });
      rolesByUser.set(r.user_id, list);
    }

    return staff.map((s) => ({
      id: s.id,
      profile: s.profiles
        ? {
            id: s.profiles.id,
            full_name: s.profiles.full_name ?? '',
            email: s.profiles.email ?? '',
          }
        : null,
      user_roles: rolesByUser.get(s.user_id) ?? [],
    }));
  }

  departmentPresets(level?: string): DepartmentPreset[] {
    return getDepartmentPresets(level);
  }

  /** Resolve the tenant's institution level from its organization `type`. */
  async institutionLevel(tenantId: string): Promise<{ level: string | null }> {
    if (!tenantId) return { level: null };
    const org = await this.prisma.organizations.findFirst({
      where: { tenant_id: tenantId },
      select: { type: true },
    });
    return { level: org?.type ?? null };
  }
}
