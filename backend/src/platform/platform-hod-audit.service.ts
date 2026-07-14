import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeRole, APP_ROLES } from '../auth/app-roles';
import { assertHodUserInTenant } from '../principal/principal-hod-tenant-guard';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { AssignHodDto } from './dto/assign-hod.dto';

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

  /** Whether the caller themself holds a platform-admin role (any tenant). */
  async isPlatformAdmin(userId: string): Promise<{ isPlatformAdmin: boolean }> {
    const roles = await this.prisma.user_roles.findMany({
      where: { user_id: userId },
      select: { role: true },
      take: 100,
    });
    const isPlatformAdmin = roles.some(
      (r) => normalizeRole(r.role) === APP_ROLES.PLATFORM_ADMIN,
    );
    return { isPlatformAdmin };
  }

  /** Departments in the caller's tenant, flagged with whether a HOD is bound. */
  async departments(userId: string): Promise<DepartmentOption[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const departments = await this.prisma.departments.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true, head_of_department_id: true },
      orderBy: { name: 'asc' },
      take: 1000,
    });
    if (!departments.length) return [];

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
  async orphanedHods(userId: string): Promise<OrphanedHodRow[]> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];

    const hodRoles = await this.prisma.user_roles.findMany({
      where: { tenant_id: tenantId, role: { in: HOD_ROLES } },
      select: { user_id: true },
      take: 500,
    });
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
      where: { id: { in: orphanIds }, tenant_id: tenantId },
      select: { id: true, full_name: true, email: true },
    });
    const profileById = new Map(profiles.map((p) => [p.id, p]));

    return orphanIds.map((id) => {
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
  ): Promise<{ success: boolean }> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new BadRequestException('Tenant context required');

    const department = await this.prisma.departments.findFirst({
      where: { id: dto.departmentId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!department) throw new NotFoundException('Department not found');

    // Re-assert the HOD user belongs to this tenant before the write.
    await assertHodUserInTenant(this.prisma, tenantId, dto.hodId);

    const existing = await this.prisma.hod_assignments.findFirst({
      where: {
        tenant_id: tenantId,
        department_id: dto.departmentId,
        user_id: dto.hodId,
        end_date: null,
      },
      select: { id: true },
    });
    if (existing) return { success: true };

    const today = await resolveTenantLocalDate(this.prisma, tenantId);
    await this.prisma.hod_assignments.create({
      data: {
        tenant_id: tenantId,
        department_id: dto.departmentId,
        user_id: dto.hodId,
        start_date: today,
      },
    });
    return { success: true };
  }
}
