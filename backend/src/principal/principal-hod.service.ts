import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrphanedHod } from './principal.service';
import { assertHodUserInTenant } from './principal-hod-tenant-guard';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

/**
 * Read-side service that finds "orphaned" HODs — users holding the `hod` role
 * in the tenant who have no active department assignment. Reuses the
 * hod_assignments / user_roles model the staff-hod audit relies on. Tenant id
 * is always resolved from the JWT (passed in by the controller).
 */
@Injectable()
export class PrincipalHodService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Assign a user as Head of Department. Closes any existing open assignment for
   * the same user+department, then opens a new one dated today. tenant_id is the
   * caller's (from the JWT) — the department must belong to that tenant.
   */
  async assignHod(tenantId: string, departmentId: string, userId: string) {
    if (!tenantId) throw new BadRequestException('Tenant context required');

    const department = await this.prisma.departments.findFirst({
      where: { id: departmentId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!department) throw new NotFoundException('Department not found');

    // R15-01: validate the HOD user belongs to this tenant BEFORE the write.
    // hod_assignments.user_id is a global auth_users FK (no tenant scope) and
    // Prisma bypasses RLS, so an unvalidated hod_id would bind a foreign-tenant
    // user as Head of Department in the caller's tenant.
    await assertHodUserInTenant(this.prisma, tenantId, userId);

    // start_date is @db.Date and part of @@unique([department_id, user_id,
    // start_date]). Writing new Date() (a UTC timestamp) would truncate to the
    // UTC calendar date, storing the wrong day for an early-morning create in a
    // UTC+ tenant. Use the tenant-LOCAL calendar date (YYYY-MM-DD string).
    const today = await resolveTenantLocalDate(this.prisma, tenantId);

    // Idempotency: if an identical open assignment already exists, return it.
    const existing = await this.prisma.hod_assignments.findFirst({
      where: {
        tenant_id: tenantId,
        department_id: departmentId,
        user_id: userId,
        end_date: null,
      },
    });
    if (existing) return existing;

    return this.prisma.hod_assignments.create({
      data: {
        tenant_id: tenantId,
        department_id: departmentId,
        user_id: userId,
        start_date: today,
      },
    });
  }

  /** HOD-role users without an active department assignment. */
  async orphanedHods(tenantId: string): Promise<OrphanedHod[]> {
    if (!tenantId) return [];

    // Users carrying a HOD role within this tenant.
    const hodRoles = await this.prisma.user_roles.findMany({
      where: { tenant_id: tenantId, role: { in: ['hod', 'hod_tvet'] } },
      select: { user_id: true },
      take: 500,
    });
    const hodUserIds = [...new Set(hodRoles.map((r) => r.user_id))];
    if (!hodUserIds.length) return [];

    // Users with an ACTIVE (open-ended) assignment are not orphaned.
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

    const [profiles, staff] = await Promise.all([
      this.prisma.profiles.findMany({
        // prisma-scan-allow-unbounded: bounded by the in:orphanIds set
        where: { id: { in: orphanIds } },
        select: { id: true, full_name: true, email: true },
      }),
      this.prisma.staff.findMany({
        // prisma-scan-allow-unbounded: bounded by the in:orphanIds set
        where: { tenant_id: tenantId, user_id: { in: orphanIds } },
        select: { user_id: true, staff_number: true },
      }),
    ]);
    const profileById = new Map(profiles.map((p) => [p.id, p]));
    const staffByUser = new Map(staff.map((s) => [s.user_id, s.staff_number]));

    return orphanIds.map((id) => {
      const profile = profileById.get(id);
      return {
        user_id: id,
        full_name: profile?.full_name ?? '',
        email: profile?.email ?? '',
        employee_number: staffByUser.get(id) ?? undefined,
      };
    });
  }
}
