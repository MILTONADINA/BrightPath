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
      // Chair dashboard operates on university_courses (course_sections.course_id
      // FKs there); counting prisma.courses reported a different table's rows.
      this.prisma.university_courses.count({ where: { tenant_id: tenantId } }),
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
    // Read university_courses so the id the UI hands back to createCourseSection
    // resolves against the same table university-chair-sections validates against
    // (course_sections.course_id FKs university_courses). Reading prisma.courses
    // returned ids from a disjoint UUID space → Create Section 404'd every time.
    return this.prisma.university_courses.findMany({
      where: { tenant_id: tenantId },
      orderBy: { code: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
        credits: true,
        is_active: true,
        // StaffAllocationTab renders per-course sections; without the include the
        // Sections column was always empty.
        course_sections: {
          select: {
            id: true,
            section_number: true,
            status: true,
            current_enrollment: true,
            max_enrollment: true,
            instructor_id: true,
          },
        },
      },
      take: 100,
    });
  }

  async getDeptStaff(tenantId: string) {
    return this.prisma.staff.findMany({
      where: { tenant_id: tenantId, deleted_at: null },
      select: { id: true, user_id: true, users: { select: { email: true } } },
      take: 100,
    });
  }
}
