import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { HodGradesService } from './hod-grades.service';
import {
  assertHeadsDepartment,
  assertCanRevokeDelegation,
  createDelegationIdempotent,
  findHeadedDepartment,
  resolveCallerStaffId,
  HodCaller,
} from './hod-headship';
import { DEPARTMENT_STAFF_SELECT } from './department-staff-select';
import { departmentStaffWhere } from './hod-department-match.helper';

export type { HodCaller } from './hod-headship';

@Injectable()
export class HodService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gradesService: HodGradesService,
  ) {}

  async findHodDepartment(userId: string, tenantId: string) {
    // head_of_department_id stores a staff.id, not the auth user id (was null).
    const staffId = await resolveCallerStaffId(this.prisma, userId, tenantId);
    if (!staffId) return null;
    return this.prisma.departments.findFirst({
      where: { tenant_id: tenantId, head_of_department_id: staffId },
    });
  }

  async findDepartmentById(id: string, tenantId: string, caller?: HodCaller) {
    return findHeadedDepartment(this.prisma, id, tenantId, caller);
  }

  async findDepartmentStaff(id: string, tenantId: string, caller?: HodCaller) {
    const department = await this.findDepartmentById(id, tenantId, caller);
    return this.prisma.staff.findMany({
      // staff.department holds the department UUID (API create path) OR its name
      // (legacy importer) — match both, see hod-department-match.helper.
      where: departmentStaffWhere(tenantId, department.id, department.name),
      select: DEPARTMENT_STAFF_SELECT, // PII clamp: identity-only (no salary/bank/national_id/tax/DOB)
      orderBy: { created_at: 'asc' },
      take: 100,
    });
  }

  async countDepartmentStaff(id: string, tenantId: string, caller?: HodCaller) {
    const department = await this.findDepartmentById(id, tenantId, caller);
    return this.prisma.staff.count({
      where: departmentStaffWhere(tenantId, department.id, department.name),
    });
  }

  async findDelegations(
    departmentId: string,
    tenantId: string,
    caller?: HodCaller,
  ) {
    // Object-level auth: HOD may only list their OWN department (privileged roles skip inside findHeadedDepartment).
    await findHeadedDepartment(this.prisma, departmentId, tenantId, caller);
    return this.prisma.department_delegations.findMany({
      where: { department_id: departmentId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async findActiveDelegations(
    departmentId: string,
    tenantId: string,
    caller?: HodCaller,
  ) {
    await findHeadedDepartment(this.prisma, departmentId, tenantId, caller);
    const rows = await this.prisma.department_delegations.findMany({
      where: {
        department_id: departmentId,
        tenant_id: tenantId,
        is_active: true,
      },
      orderBy: { start_date: 'desc' },
      take: 100,
    });
    // Enrich each row with the delegate identity so the UI names the staff member.
    const ids = [...new Set(rows.map((r) => r.delegate_id))];
    if (ids.length === 0) return rows;
    const people = await this.prisma.profiles.findMany({
      // prisma-scan-allow-unbounded: bounded by the in:ids set (one page of rows).
      where: { id: { in: ids }, tenant_id: tenantId },
      select: { id: true, full_name: true, email: true },
    });
    const byId = new Map(people.map((p) => [p.id, p]));
    return rows.map((r) => ({
      ...r,
      profiles: byId.get(r.delegate_id) ?? null,
    }));
  }

  async createDelegation(
    data: Prisma.department_delegationsUncheckedCreateInput,
    caller: HodCaller,
  ) {
    // Object-level auth: ADMIN/PRINCIPAL school-wide; a plain HOD may only create on the TARGET department (:id) they head.
    if (data.department_id) {
      await assertHeadsDepartment(
        this.prisma,
        data.department_id,
        data.tenant_id,
        caller.userId,
        caller.roles,
      );
    }
    // Tenant guard: department_id (path) + delegate_id (body) are client FKs; Prisma bypasses RLS — confirm tenant first.
    if (data.department_id) {
      await this.findDepartmentById(data.department_id, data.tenant_id);
    }
    const delegate = await this.prisma.profiles.findFirst({
      where: {
        id: data.delegate_id,
        tenant_id: data.tenant_id,
      },
      select: { id: true },
    });
    if (!delegate) throw new NotFoundException('Delegate not found');
    // R85 idempotency: return any existing active (tenant, department, delegate) so a double-submit returns the prior row.
    return createDelegationIdempotent(this.prisma, data);
  }
  async revokeDelegation(
    delegationId: string,
    tenantId: string,
    caller: HodCaller,
  ) {
    const delegation = await this.prisma.department_delegations.findFirst({
      where: { id: delegationId, tenant_id: tenantId },
    });
    if (!delegation) throw new NotFoundException('Delegation not found');
    // Object-level auth: a plain HOD may revoke only own delegations or one on a headed department; ADMIN/PRINCIPAL school-wide.
    await assertCanRevokeDelegation(
      this.prisma,
      delegation,
      tenantId,
      caller.userId,
      caller.roles,
    );
    return this.prisma.department_delegations.update({
      where: { id: delegationId },
      data: { is_active: false, end_date: new Date() },
    });
  }

  async findDepartmentSubjects(
    id: string,
    tenantId: string,
    caller?: HodCaller,
  ) {
    const department = await this.findDepartmentById(id, tenantId, caller);
    return this.prisma.subjects.findMany({
      where: { tenant_id: tenantId, category: department.name },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  // ── Delegated to HodGradesService ──
  findPendingGrades(
    departmentId: string,
    tenantId: string,
    caller?: HodCaller,
  ) {
    return this.gradesService.findPendingGrades(departmentId, tenantId, caller);
  }

  verifyGrades(
    ids: string[],
    verifierId: string,
    tid: string,
    roles?: string[],
  ) {
    return this.gradesService.verifyGrades(ids, verifierId, tid, roles);
  }
  findDepartmentAnnouncements(authorId: string, tenantId: string) {
    return this.gradesService.findDepartmentAnnouncements(authorId, tenantId);
  }
  createAnnouncement(data: Prisma.announcementsUncheckedCreateInput) {
    return this.gradesService.createAnnouncement(data);
  }
  async getStats(id: string, tenantId: string, caller?: HodCaller) {
    // Assert headship (and existence) before delegating the stats aggregation.
    await findHeadedDepartment(this.prisma, id, tenantId, caller);
    return this.gradesService.getStats(id, tenantId);
  }
}
