import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { HodGradesService } from './hod-grades.service';
import {
  assertHeadsDepartment,
  assertCanRevokeDelegation,
  createDelegationIdempotent,
} from './hod-headship';
import { DEPARTMENT_STAFF_SELECT } from './department-staff-select';

/** Caller identity used for object-level (headship) authorization. */
export interface HodCaller {
  userId: string;
  roles?: string[];
}

@Injectable()
export class HodService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gradesService: HodGradesService,
  ) {}

  // ========== DEPARTMENT INFO ==========

  async findHodDepartment(staffId: string, tenantId: string) {
    const where = { tenant_id: tenantId, head_of_department_id: staffId };
    return this.prisma.departments.findFirst({ where });
  }

  async findDepartmentById(departmentId: string, tenantId: string) {
    const department = await this.prisma.departments.findFirst({
      where: { id: departmentId, tenant_id: tenantId },
    });
    if (!department) throw new NotFoundException('Department not found');
    return department;
  }

  // ========== DEPARTMENT STAFF ==========

  async findDepartmentStaff(departmentId: string, tenantId: string) {
    const department = await this.findDepartmentById(departmentId, tenantId);
    return this.prisma.staff.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        department: department.name,
      },
      select: DEPARTMENT_STAFF_SELECT, // PII clamp: identity-only (no salary/bank/national_id/tax/DOB)
      orderBy: { created_at: 'asc' },
      take: 100,
    });
  }

  async countDepartmentStaff(departmentId: string, tenantId: string) {
    const department = await this.findDepartmentById(departmentId, tenantId);
    return this.prisma.staff.count({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        department: department.name,
      },
    });
  }

  // ========== DELEGATIONS ==========

  async findDelegations(departmentId: string, tenantId: string) {
    return this.prisma.department_delegations.findMany({
      where: { department_id: departmentId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async findActiveDelegations(departmentId: string, tenantId: string) {
    return this.prisma.department_delegations.findMany({
      where: {
        department_id: departmentId,
        tenant_id: tenantId,
        is_active: true,
      },
      orderBy: { start_date: 'desc' },
      take: 100,
    });
  }

  async createDelegation(
    data: Prisma.department_delegationsUncheckedCreateInput,
    caller: HodCaller,
  ) {
    // Object-level auth: ADMIN/PRINCIPAL keep school-wide scope; a plain HOD may
    // only create a delegation on the TARGET department (:id) they head.
    if (data.department_id) {
      await assertHeadsDepartment(
        this.prisma,
        data.department_id,
        data.tenant_id,
        caller.userId,
        caller.roles,
      );
    }

    // Tenant guard: department_id arrives from the URL path param and
    // delegate_id from the request body. Prisma bypasses RLS, so each FK only
    // needs the row to exist in SOME tenant — without this check a tenant-A HOD
    // could create a delegation against a tenant-B department_id (and an
    // arbitrary cross-tenant delegate), stamping tenant_id=A but referencing
    // foreign rows and corrupting tenant-A delegation state. Confirm both
    // referenced ids belong to the caller's tenant (404 on miss) before the
    // create, mirroring findDepartmentById and the SameTenantUserGuard
    // (profiles-by-tenant) user-membership pattern.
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

    // R85 idempotency: return any existing active delegation for the same
    // (tenant, department, delegate) so a double-submit returns the prior row.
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

    // Object-level auth: a plain HOD may revoke only their own delegations or
    // one on a department they head; ADMIN/PRINCIPAL keep school-wide scope.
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

  // ========== DEPARTMENT SUBJECTS ==========

  async findDepartmentSubjects(departmentId: string, tenantId: string) {
    const department = await this.findDepartmentById(departmentId, tenantId);
    return this.prisma.subjects.findMany({
      where: { tenant_id: tenantId, category: department.name },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  // ── Delegated to HodGradesService ──

  findPendingGrades(departmentId: string, tenantId: string) {
    return this.gradesService.findPendingGrades(departmentId, tenantId);
  }

  verifyGrades(
    gradeIds: string[],
    verifierId: string,
    tenantId: string,
    roles?: string[],
  ) {
    return this.gradesService.verifyGrades(
      gradeIds,
      verifierId,
      tenantId,
      roles,
    );
  }

  findDepartmentAnnouncements(authorId: string, tenantId: string) {
    return this.gradesService.findDepartmentAnnouncements(authorId, tenantId);
  }

  createAnnouncement(data: Prisma.announcementsUncheckedCreateInput) {
    return this.gradesService.createAnnouncement(data);
  }

  getStats(departmentId: string, tenantId: string) {
    return this.gradesService.getStats(departmentId, tenantId);
  }
}
