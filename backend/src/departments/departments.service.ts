import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class DepartmentsService {
  constructor(private prisma: PrismaService) {}

  async findAll(tenantId?: string, schoolId?: string) {
    const where: Prisma.departmentsWhereInput = {};
    if (tenantId) where.tenant_id = tenantId;
    if (schoolId) where.school_id = schoolId;

    return this.prisma.departments.findMany({
      where,
      orderBy: { name: 'asc' },
    });
  }

  async getStats(departmentId: string) {
    // Staff count (assuming staff.department holds the ID)
    const staffCount = await this.prisma.staff.count({
      where: { department: departmentId },
    });

    // Courses count - schema does not have department_id on courses
    // We will set to 0 for now to avoid errors
    const coursesCount = 0;

    // Active assessments - cannot link without course department
    const activeAssessments = 0;
    const pendingGrades = 0;

    return {
      staffCount,
      coursesCount,
      activeAssessments,
      pendingGrades,
      passRate: 0,
    };
  }
}
