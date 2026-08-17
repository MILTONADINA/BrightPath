import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  chairCourses,
  chairStaff,
  chairStats,
} from './university-chair-dashboard.helper';
import { UniversityPageQueryDto } from './dto/university-page.dto';
import {
  chairCoursesPage,
  chairStaffPage,
} from './university-chair-page.helper';

@Injectable()
export class UniversityDepartmentsService {
  constructor(private prisma: PrismaService) {}

  async getDepartments(tenantId: string) {
    const departments = await this.prisma.academic_departments.findMany({
      where: { tenant_id: tenantId, is_active: true },
      include: {
        faculties: { select: { faculty_name: true } },
        users_academic_departments_chair_idTousers: {
          select: { first_name: true, last_name: true },
        },
      },
      orderBy: { name: 'asc' },
      take: 100,
    });
    return departments.map((d) => ({
      id: d.id,
      name: d.name,
      code: d.code,
      description: d.description,
      faculty_id: d.faculty_id,
      chair_id: d.chair_id,
      is_active: d.is_active,
      faculty: d.faculties ? { name: d.faculties.faculty_name } : null,
      chair: d.users_academic_departments_chair_idTousers
        ? {
            first_name:
              d.users_academic_departments_chair_idTousers.first_name ?? '',
            last_name:
              d.users_academic_departments_chair_idTousers.last_name ?? '',
          }
        : null,
      created_at: d.created_at,
      updated_at: d.updated_at,
    }));
  }

  async getDepartmentById(tenantId: string, id: string) {
    const department = await this.prisma.academic_departments.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        faculties: { select: { faculty_name: true } },
        users_academic_departments_chair_idTousers: {
          select: { first_name: true, last_name: true },
        },
      },
    });
    if (!department)
      throw new NotFoundException(`Department with ID ${id} not found`);
    return {
      id: department.id,
      name: department.name,
      code: department.code,
      description: department.description,
      faculty_id: department.faculty_id,
      chair_id: department.chair_id,
      is_active: department.is_active,
      faculty: department.faculties
        ? { name: department.faculties.faculty_name }
        : null,
      chair: department.users_academic_departments_chair_idTousers
        ? {
            first_name:
              department.users_academic_departments_chair_idTousers
                .first_name ?? '',
            last_name:
              department.users_academic_departments_chair_idTousers.last_name ??
              '',
          }
        : null,
      created_at: department.created_at,
      updated_at: department.updated_at,
    };
  }

  async deleteDepartment(tenantId: string, id: string) {
    const existing = await this.prisma.academic_departments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing)
      throw new NotFoundException(`Department with ID ${id} not found`);
    const [programCount, courseCount] = await Promise.all([
      this.prisma.academic_programs.count({ where: { department_id: id } }),
      this.prisma.university_courses.count({ where: { department_id: id } }),
    ]);
    if (programCount > 0 || courseCount > 0) {
      throw new ConflictException(
        `Cannot delete department with ${programCount} programs and ${courseCount} courses. Remove them first.`,
      );
    }
    await this.prisma.academic_departments.deleteMany({
      where: { id, tenant_id: tenantId },
    });
    return { success: true, message: 'Department deleted successfully' };
  }

  async getDeptChairStats(tenantId: string, userId: string, roles: string[]) {
    return chairStats(this.prisma, tenantId, userId, roles);
  }

  async getDeptCourses(tenantId: string, userId: string, roles: string[]) {
    return chairCourses(this.prisma, tenantId, userId, roles);
  }

  async getDeptStaff(tenantId: string, userId: string, roles: string[]) {
    return chairStaff(this.prisma, tenantId, userId, roles);
  }

  getDeptCoursesPage(
    tenantId: string,
    userId: string,
    roles: string[],
    query: UniversityPageQueryDto,
  ) {
    return chairCoursesPage(this.prisma, tenantId, userId, roles, query);
  }

  getDeptStaffPage(
    tenantId: string,
    userId: string,
    roles: string[],
    query: UniversityPageQueryDto,
  ) {
    return chairStaffPage(this.prisma, tenantId, userId, roles, query);
  }
}
