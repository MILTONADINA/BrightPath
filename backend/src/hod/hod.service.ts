import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { HodGradesService } from './hod-grades.service';

@Injectable()
export class HodService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gradesService: HodGradesService,
  ) {}

  // ========== DEPARTMENT INFO ==========

  async findHodDepartment(staffId: string, tenantId: string) {
    return this.prisma.departments.findFirst({
      where: { tenant_id: tenantId, head_of_department_id: staffId },
    });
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
      include: { profiles: { select: { full_name: true, email: true } } },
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
  ) {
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

    return this.prisma.department_delegations.create({ data });
  }

  async revokeDelegation(delegationId: string, tenantId: string) {
    const delegation = await this.prisma.department_delegations.findFirst({
      where: { id: delegationId, tenant_id: tenantId },
    });
    if (!delegation) throw new NotFoundException('Delegation not found');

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

  verifyGrades(gradeIds: string[], verifierId: string, tenantId: string) {
    return this.gradesService.verifyGrades(gradeIds, verifierId, tenantId);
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
