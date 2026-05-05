import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

/**
 * StaffCoreCrudService — findAll/findOne/update/remove/getStats split from StaffCoreService.
 */
@Injectable()
export class StaffCoreCrudService {
  constructor(private prisma: PrismaService) {}

  async getStats(tenantId: string) {
    const where: Prisma.staffWhereInput = { tenant_id: tenantId };

    const [total, active, onLeave, teaching, fullTime, partTime, contract] =
      await Promise.all([
        this.prisma.staff.count({ where }),
        this.prisma.staff.count({
          where: { ...where, employment_status: 'active' },
        }),
        this.prisma.staff.count({
          where: { ...where, employment_status: 'on_leave' },
        }),
        this.prisma.staff.count({
          where: { ...where, staffSubjectAssignments: { some: {} } },
        }),
        this.prisma.staff.count({
          where: { ...where, employee_type: 'full_time' },
        }),
        this.prisma.staff.count({
          where: { ...where, employee_type: 'part_time' },
        }),
        this.prisma.staff.count({
          where: { ...where, employee_type: 'contract' },
        }),
      ]);

    return {
      total,
      active,
      onLeave,
      teaching,
      nonTeaching: total - teaching,
      fullTime,
      partTime,
      contract,
    };
  }

  async findAll(params: {
    tenantId: string;
    organizationId?: string;
    employmentType?: string;
    employmentStatus?: string;
    department?: string;
    isTeachingStaff?: boolean;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const {
      tenantId,
      organizationId,
      employmentType,
      employmentStatus,
      department,
      search,
      page = 1,
      limit = 50,
    } = params;
    const where: Prisma.staffWhereInput = { tenant_id: tenantId };

    if (organizationId) where.organization_id = organizationId;
    if (employmentType) where.employee_type = employmentType;
    if (employmentStatus) where.employment_status = employmentStatus;
    if (department) where.department = department;
    if (search) {
      where.OR = [
        { staff_number: { contains: search, mode: 'insensitive' } },
        { designation: { contains: search, mode: 'insensitive' } },
        { profiles: { full_name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.staff.findMany({
        where,
        take: limit,
        skip,
        include: { users: true, profiles: true },
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.staff.count({ where }),
    ]);

    return { data, meta: { total, page, limit } };
  }

  async findOne(id: string, tenantId: string) {
    return this.prisma.staff.findFirst({
      where: { id, tenant_id: tenantId },
      include: { users: true, profiles: true },
    });
  }

  async update(id: string, tenantId: string, data: Prisma.staffUpdateInput) {
    const existing = await this.prisma.staff.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new BadRequestException('Staff member not found');
    return this.prisma.staff.update({ where: { id }, data });
  }

  async remove(id: string, tenantId: string) {
    const existing = await this.prisma.staff.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new BadRequestException('Staff member not found');
    return this.prisma.staff.deleteMany({ where: { id, tenant_id: tenantId } });
  }
}
