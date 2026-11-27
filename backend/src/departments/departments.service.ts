import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';
import { DepartmentsCreateDepartmentDto } from './dto/create-department.dto';
import { DepartmentsUpdateDepartmentDto } from './dto/update-department.dto';
import { BulkDepartmentItemDto } from './dto/bulk-create-departments.dto';
import { DepartmentsQueryDto } from './dto/departments-query.dto';
import { assertNoDepartmentDependents } from './department-delete-guard';
import { assertDepartmentFksInTenant } from './department-fk-guard';
import { getDepartmentStats } from './departments-stats.helper';
import { DEPARTMENTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import { findDepartmentPage } from './departments-page.helper';
import {
  DEPARTMENT_AUDIT_ACTION,
  auditedDepartmentWrite,
  bulkCreateDepartmentsAudited,
  deleteDepartmentAudited,
  suppliedFieldNames,
} from './department-audit.helper';
import {
  departmentCreateData,
  departmentUpdateData,
} from './department-write-data.helper';
import {
  DepartmentLeafScope,
  assertDepartmentInScope,
  departmentScopeWhere,
  narrowToLeaf,
  requireWriteLeaf,
} from './department-scope.helper';

/**
 * Feature 13 FR-002: every method takes the tenant plus leaf scope the
 * `department.read` / `department.manage` grant was issued at, and predicates
 * both `tenant_id` and `organization_id` (ADR-006). Nothing here reads a role
 * label, an `hod_assignments` row or a department name as authority, and no
 * method creates, enables or invokes a specialist family effect.
 */
@Injectable()
export class DepartmentsService {
  constructor(private prisma: PrismaService) {}

  async create(
    data: DepartmentsCreateDepartmentDto,
    scope: DepartmentLeafScope,
  ) {
    const organizationId = requireWriteLeaf(scope, data.school_id);
    // R15-02: reject a cross-tenant head_of_department_id / school_id before write.
    await assertDepartmentFksInTenant(this.prisma, scope.tenantId, {
      head_of_department_id: data.head_of_department_id,
      school_id: organizationId,
    });

    // BP-AUDIT-WRITE-001: the row and its department.created fact commit together.
    return auditedDepartmentWrite(
      this.prisma,
      scope,
      DEPARTMENT_AUDIT_ACTION.created,
      (tx) =>
        tx.departments.create({
          data: departmentCreateData(scope.tenantId, organizationId, data),
          omit: DEPARTMENTS_UNAPPLIED_OMIT,
        }),
    );
  }

  /**
   * Bulk-create departments (presets wizard). All-or-nothing: every item's
   * leaf and FKs are checked in the caller's tenant and granted leaves before
   * the single createMany statement. Returns the count of created rows.
   */
  async createBulk(items: BulkDepartmentItemDto[], scope: DepartmentLeafScope) {
    const leaves = items.map((d) => requireWriteLeaf(scope, d.school_id));
    for (const [i, d] of items.entries()) {
      await assertDepartmentFksInTenant(this.prisma, scope.tenantId, {
        head_of_department_id: d.head_of_department_id,
        school_id: leaves[i],
      });
    }

    const data = items.map((d, i) =>
      departmentCreateData(scope.tenantId, leaves[i], d),
    );
    // One department.created fact per inserted row, in the same transaction.
    const created = await bulkCreateDepartmentsAudited(
      this.prisma,
      scope,
      data,
    );
    return { success: true, created };
  }

  async findAll(scope: DepartmentLeafScope, query: DepartmentsQueryDto = {}) {
    return findDepartmentPage(
      this.prisma,
      narrowToLeaf(scope, query.schoolId),
      query,
    );
  }

  async findOne(id: string, scope: DepartmentLeafScope) {
    const department = await this.prisma.departments.findFirst({
      where: { id, ...departmentScopeWhere(scope) },
      omit: DEPARTMENTS_UNAPPLIED_OMIT,
      include: {
        staff_departments: {
          // R70: hide soft-deleted staff (membership row survives, no cascade).
          where: { tenant_id: scope.tenantId, staff: { deleted_at: null } },
          include: {
            // PII clamp: identity fields only, never salary/PII.
            staff: {
              select: {
                id: true,
                staff_number: true,
                designation: true,
                profiles: { select: { full_name: true } },
              },
            },
          },
        },
      },
    });

    if (!department) {
      throw new NotFoundException('Department not found');
    }

    return department;
  }

  async update(
    id: string,
    data: DepartmentsUpdateDepartmentDto,
    scope: DepartmentLeafScope,
  ) {
    await assertDepartmentInScope(this.prisma, id, scope);
    if (data.school_id !== undefined) {
      requireWriteLeaf(scope, data.school_id);
    }

    // R15-02: validate any newly-supplied FK belongs to this tenant before write.
    await assertDepartmentFksInTenant(this.prisma, scope.tenantId, {
      head_of_department_id: data.head_of_department_id,
      school_id: data.school_id,
    });

    // Extended unique where: the write itself carries tenant + leaf scope; the
    // department.updated fact names the supplied fields, never their values.
    return auditedDepartmentWrite(
      this.prisma,
      scope,
      DEPARTMENT_AUDIT_ACTION.updated,
      (tx) =>
        tx.departments.update({
          where: { id, AND: [departmentScopeWhere(scope)] },
          data: departmentUpdateData(data),
          omit: DEPARTMENTS_UNAPPLIED_OMIT,
        }),
      suppliedFieldNames(data),
    );
  }

  async remove(id: string, scope: DepartmentLeafScope) {
    await assertDepartmentInScope(this.prisma, id, scope);
    // All three children are ON DELETE CASCADE; hold the department locked
    // across the dependency count and the delete.
    return deleteParentWithLockedGuard(
      this.prisma,
      'departments',
      id,
      scope.tenantId,
      () => new NotFoundException('Department not found'),
      async (tx) => {
        await assertNoDepartmentDependents(tx, id, scope.tenantId);
        // department.deleted is written on the locked transaction.
        return deleteDepartmentAudited(tx, id, scope);
      },
    );
  }

  async getStats(departmentId: string, scope: DepartmentLeafScope) {
    await assertDepartmentInScope(this.prisma, departmentId, scope);
    return getDepartmentStats(this.prisma, departmentId, scope.tenantId);
  }
}
