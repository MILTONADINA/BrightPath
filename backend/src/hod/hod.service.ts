import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class HodService {
  constructor(private readonly prisma: PrismaService) {}

  // ========== DEPARTMENT INFO ==========

  async findHodDepartment(staffId: string, tenantId: string) {
    const department = await this.prisma.departments.findFirst({
      where: { tenant_id: tenantId, head_of_department_id: staffId },
    });

    return department;
  }

  async findDepartmentById(departmentId: string, tenantId: string) {
    const department = await this.prisma.departments.findFirst({
      where: { id: departmentId, tenant_id: tenantId },
    });

    if (!department) {
      throw new NotFoundException('Department not found');
    }

    return department;
  }

  // ========== DEPARTMENT STAFF ==========

  async findDepartmentStaff(departmentId: string, tenantId: string) {
    // Note: staff.department is a varchar field, not a foreign key
    // We'll need to get the department name first
    const department = await this.findDepartmentById(departmentId, tenantId);

    return this.prisma.staff.findMany({
      where: { tenant_id: tenantId, department: department.name },
      include: { profiles: { select: { full_name: true, email: true } } },
      orderBy: { created_at: 'asc' },
      take: 100,
    });
  }

  async countDepartmentStaff(departmentId: string, tenantId: string) {
    const department = await this.findDepartmentById(departmentId, tenantId);

    return this.prisma.staff.count({
      where: { tenant_id: tenantId, department: department.name },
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
    return this.prisma.department_delegations.create({
      data,
    });
  }

  async revokeDelegation(delegationId: string, tenantId: string) {
    const delegation = await this.prisma.department_delegations.findFirst({
      where: { id: delegationId, tenant_id: tenantId },
    });

    if (!delegation) {
      throw new NotFoundException('Delegation not found');
    }

    return this.prisma.department_delegations.update({
      where: { id: delegationId },
      data: {
        is_active: false,
        end_date: new Date(),
      },
    });
  }

  // ========== DEPARTMENT SUBJECTS ==========

  async findDepartmentSubjects(departmentId: string, tenantId: string) {
    const department = await this.findDepartmentById(departmentId, tenantId);

    return this.prisma.subjects.findMany({
      where: {
        tenant_id: tenantId,
        // Use department name since subjects may not have direct FK
        category: department.name,
      },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  // ========== GRADES VERIFICATION ==========

  async findPendingGrades(departmentId: string, tenantId: string) {
    const _department = await this.findDepartmentById(departmentId, tenantId);

    // Get unverified grades (verified_at is null)
    return this.prisma.grades.findMany({
      where: {
        tenant_id: tenantId,
        verified_at: null,
      },
      include: {
        students: {
          select: {
            admission_number: true,
            profiles: { select: { full_name: true } },
          },
        },
        subjects: { select: { name: true, code: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async verifyGrades(gradeIds: string[], verifierId: string, tenantId: string) {
    return this.prisma.grades.updateMany({
      where: {
        id: { in: gradeIds },
        tenant_id: tenantId,
      },
      data: {
        verified_at: new Date(),
        verified_by: verifierId,
      },
    });
  }

  // ========== ANNOUNCEMENTS ==========

  async findDepartmentAnnouncements(authorId: string, tenantId: string) {
    return this.prisma.announcements.findMany({
      where: {
        tenant_id: tenantId,
        author_id: authorId,
      },
      // announcements doesn't have direct profiles relation
      // author_id links to profiles but include syntax differs
      orderBy: { created_at: 'desc' },
      take: 20,
    });
  }

  async createAnnouncement(data: Prisma.announcementsUncheckedCreateInput) {
    return this.prisma.announcements.create({
      data: {
        ...data,
        is_published: true,
        publish_at: new Date(),
      },
    });
  }

  // ========== STATS ==========

  async getStats(departmentId: string, tenantId: string) {
    const department = await this.findDepartmentById(departmentId, tenantId);

    const [staffCount, activeDelegations, pendingGrades] = await Promise.all([
      this.prisma.staff.count({
        where: { tenant_id: tenantId, department: department.name },
      }),
      this.prisma.department_delegations.count({
        where: {
          department_id: departmentId,
          tenant_id: tenantId,
          is_active: true,
        },
      }),
      this.prisma.grades.count({
        where: {
          tenant_id: tenantId,
          verified_at: null,
        },
      }),
    ]);

    return {
      departmentName: department.name,
      staffCount,
      activeDelegations,
      pendingGrades,
    };
  }
}
