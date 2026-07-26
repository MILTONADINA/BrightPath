import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { DepartmentsCreateDepartmentDto } from './dto/create-department.dto';
import { DepartmentsUpdateDepartmentDto } from './dto/update-department.dto';
import { BulkDepartmentItemDto } from './dto/bulk-create-departments.dto';
import { assertNoDepartmentDependents } from './department-delete-guard';
import { assertDepartmentFksInTenant } from './department-fk-guard';

@Injectable()
export class DepartmentsService {
  constructor(private prisma: PrismaService) {}

  async create(data: DepartmentsCreateDepartmentDto, tenantId: string) {
    // R15-02: reject a cross-tenant head_of_department_id / school_id before write.
    await assertDepartmentFksInTenant(this.prisma, tenantId, {
      head_of_department_id: data.head_of_department_id,
      school_id: data.school_id,
    });

    return this.prisma.departments.create({
      data: {
        tenant_id: tenantId,
        name: data.name,
        code: data.code,
        description: data.description,
        head_of_department_id: data.head_of_department_id,
        // Dual-write: school_id (legacy) ↔ organization_id (canonical, Q-3).
        school_id: data.school_id,
        organization_id: data.school_id,
        budget_allocated: data.budget_allocated,
        is_active: data.is_active ?? true,
      },
    });
  }

  /**
   * Bulk-create departments for a tenant (used by the presets wizard).
   * tenant_id is forced from the caller; body-supplied tenant_id is ignored.
   * Returns the count of created rows.
   */
  async createBulk(items: BulkDepartmentItemDto[], tenantId: string) {
    // R15-02: whole-batch reject if ANY item carries a cross-tenant FK.
    for (const d of items) {
      await assertDepartmentFksInTenant(this.prisma, tenantId, {
        head_of_department_id: d.head_of_department_id,
        school_id: d.school_id,
      });
    }

    const data = items.map((d) => ({
      tenant_id: tenantId,
      name: d.name,
      code: d.code,
      description: d.description,
      head_of_department_id: d.head_of_department_id,
      // Dual-write school_id ↔ organization_id during the Q-3 transition.
      school_id: d.school_id,
      organization_id: d.school_id,
      budget_allocated: d.budget_allocated,
      is_active: d.is_active ?? true,
    }));

    const result = await this.prisma.departments.createMany({
      data,
      skipDuplicates: true,
    });
    return { success: true, created: result.count };
  }

  async findAll(tenantId: string, schoolId?: string) {
    const where: Prisma.departmentsWhereInput = { tenant_id: tenantId };
    if (schoolId) where.school_id = schoolId;

    return this.prisma.departments.findMany({
      where,
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  async findOne(id: string, tenantId: string) {
    const department = await this.prisma.departments.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        staff_departments: {
          // R70: hide soft-deleted staff (membership row survives, no cascade).
          where: { staff: { deleted_at: null } },
          include: {
            // PII clamp (HOD-exposed): identity fields only, never salary/PII.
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
      throw new NotFoundException(`Department with ID ${id} not found`);
    }

    return department;
  }

  async update(id: string, data: DepartmentsUpdateDepartmentDto, tenantId: string) {
    await this.findOne(id, tenantId); // Verify existence + tenant scope

    // R15-02: validate any newly-supplied FK belongs to this tenant before write.
    await assertDepartmentFksInTenant(this.prisma, tenantId, {
      head_of_department_id: data.head_of_department_id,
      school_id: data.school_id,
    });

    return this.prisma.departments.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.code !== undefined && { code: data.code }),
        ...(data.description !== undefined && {
          description: data.description,
        }),
        ...(data.head_of_department_id !== undefined && {
          head_of_department_id: data.head_of_department_id,
        }),
        // Dual-write: keep both columns in lock-step until the contract step ships.
        ...(data.school_id !== undefined && {
          school_id: data.school_id,
          organization_id: data.school_id,
        }),
        ...(data.budget_allocated !== undefined && {
          budget_allocated: data.budget_allocated,
        }),
        ...(data.is_active !== undefined && { is_active: data.is_active }),
        updated_at: new Date(),
      },
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId); // Verify existence + tenant scope
    // Block the hard delete when it would cascade-wipe org-structure state.
    await assertNoDepartmentDependents(this.prisma, id, tenantId);

    return this.prisma.departments.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async getStats(departmentId: string, tenantId: string) {
    // Staff count via the staff_departments join table (tenant-scoped)
    const staffCount = await this.prisma.staff_departments.count({
      where: {
        department_id: departmentId,
        tenant_id: tenantId,
        left_at: null, // Only active members
      },
    });

    // Also check staff.department legacy field
    const legacyStaffCount = await this.prisma.staff.count({
      where: {
        department: departmentId,
        tenant_id: tenantId,
        deleted_at: null,
      },
    });

    // HOD assignments count
    const hodCount = await this.prisma.hod_assignments.count({
      where: { department_id: departmentId, tenant_id: tenantId },
    });

    // Active delegations count (exclude revoked + time-expired rows)
    const delegationCount = await this.prisma.department_delegations.count({
      where: {
        department_id: departmentId,
        tenant_id: tenantId,
        is_active: true,
        OR: [{ end_date: null }, { end_date: { gt: new Date() } }],
      },
    });

    return {
      staffCount: staffCount + legacyStaffCount,
      hodCount,
      delegationCount,
      // coursesCount + assessment counts need a department_id FK (absent in schema) → 0
      coursesCount: 0,
      activeAssessments: 0,
      pendingGrades: 0,
      passRate: 0,
    };
  }
}
