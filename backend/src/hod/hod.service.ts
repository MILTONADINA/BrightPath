import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DEPARTMENT_DELEGATIONS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import { HodGradesService } from './hod-grades.service';
import {
  assertCanRevokeDelegation,
  findHeadedDepartment,
  HodCaller,
} from './hod-headship';
import {
  findCallerHodDepartment,
  resolveHodCapabilities,
} from './hod-capabilities.helper';
import { DEPARTMENT_STAFF_SELECT } from './department-staff-select';
import { departmentStaffWhere } from './hod-department-match.helper';
import { createScopedDepartmentDelegation } from './hod-delegate-membership.helper';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import {
  findAppliedDelegation,
  findAppliedDelegations,
  findAppliedDepartmentSubjects,
} from './hod-applied-schema.helper';
export type { HodCaller } from './hod-headship';
@Injectable()
export class HodService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gradesService: HodGradesService,
  ) {}

  async findHodDepartment(
    userId: string,
    tenantId: string,
    roles?: string[],
    roleRows: readonly ActorRoleRow[] = [],
  ) {
    return findCallerHodDepartment(
      this.prisma,
      userId,
      tenantId,
      roles,
      roleRows,
    );
  }
  getCapabilities(
    userId: string,
    tenantId: string,
    roleRows: readonly ActorRoleRow[] = [],
  ) {
    return resolveHodCapabilities(this.prisma, userId, tenantId, roleRows);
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
    await findHeadedDepartment(this.prisma, departmentId, tenantId, caller);
    return findAppliedDelegations(this.prisma, departmentId, tenantId);
  }

  async findActiveDelegations(
    departmentId: string,
    tenantId: string,
    caller?: HodCaller,
  ) {
    await findHeadedDepartment(this.prisma, departmentId, tenantId, caller);
    const rows = await findAppliedDelegations(
      this.prisma,
      departmentId,
      tenantId,
      true,
    );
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
    return createScopedDepartmentDelegation(this.prisma, data, caller);
  }
  async revokeDelegation(
    delegationId: string,
    tenantId: string,
    caller: HodCaller,
  ) {
    const delegation = await findAppliedDelegation(
      this.prisma,
      delegationId,
      tenantId,
    );
    if (!delegation) throw new NotFoundException('Delegation not found');
    // Object-level auth: a plain HOD may revoke only own delegations or one on a headed department; ADMIN/PRINCIPAL school-wide.
    await assertCanRevokeDelegation(
      this.prisma,
      delegation,
      tenantId,
      caller.userId,
      caller.roles,
      caller.roleRows,
    );
    return this.prisma.department_delegations.update({
      where: { id: delegationId, tenant_id: tenantId },
      data: { is_active: false, end_date: new Date() },
      omit: DEPARTMENT_DELEGATIONS_UNAPPLIED_OMIT,
    });
  }

  async findDepartmentSubjects(
    id: string,
    tenantId: string,
    caller?: HodCaller,
  ) {
    await this.findDepartmentById(id, tenantId, caller);
    return findAppliedDepartmentSubjects(this.prisma, id, tenantId);
  }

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
    roleRows: readonly ActorRoleRow[] = [],
  ) {
    return this.gradesService.verifyGrades(
      ids,
      verifierId,
      tid,
      roles,
      roleRows,
    );
  }
  findDepartmentAnnouncements(
    departmentId: string,
    authorId: string,
    tenantId: string,
    caller: HodCaller,
  ) {
    return this.gradesService.findDepartmentAnnouncements(
      departmentId,
      authorId,
      tenantId,
      caller,
    );
  }
  createAnnouncement(
    input: Parameters<HodGradesService['createAnnouncement']>[0],
    caller: HodCaller,
  ) {
    return this.gradesService.createAnnouncement(input, caller);
  }
  async getStats(id: string, tenantId: string, caller?: HodCaller) {
    await findHeadedDepartment(this.prisma, id, tenantId, caller);
    return this.gradesService.getStats(id, tenantId);
  }
}
