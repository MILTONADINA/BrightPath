import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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

  async getDeptChairStats(tenantId: string) {
    const [courses, sections, staff, students] = await Promise.all([
      this.prisma.courses.count({ where: { tenant_id: tenantId } }),
      this.prisma.course_sections.count({ where: { tenant_id: tenantId } }),
      this.prisma.staff.count({
        where: { tenant_id: tenantId, deleted_at: null },
      }),
      this.prisma.students.count({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          current_status: 'active',
        },
      }),
    ]);
    return { courses, sections, staff, students };
  }

  async getDeptCourses(tenantId: string) {
    const courses = await this.prisma.courses.findMany({
      where: { tenant_id: tenantId },
      orderBy: { course_code: 'asc' },
      select: {
        id: true,
        course_code: true,
        course_name: true,
        credit_hours: true,
        is_active: true,
      },
      take: 100,
    });
    return courses.map((c) => ({
      id: c.id,
      code: c.course_code,
      name: c.course_name,
      credits: c.credit_hours,
      is_active: c.is_active,
    }));
  }

  async getDeptStaff(tenantId: string) {
    return this.prisma.staff.findMany({
      where: { tenant_id: tenantId, deleted_at: null },
      select: { id: true, user_id: true, users: { select: { email: true } } },
      take: 100,
    });
  }
}
