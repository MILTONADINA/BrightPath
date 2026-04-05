import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFacultyDto, UpdateFacultyDto } from './dto/faculty.dto';

@Injectable()
export class UniversityService {
  constructor(private prisma: PrismaService) {}

  // VC Dashboard Stats
  async getVCStats(tenantId: string) {
    const [students, staff, faculties, departments, programs, courses] =
      await Promise.all([
        this.prisma.students.count({
          where: { tenant_id: tenantId, current_status: 'active' },
        }),
        this.prisma.staff.count({
          where: { tenant_id: tenantId, employment_status: 'active' },
        }),
        this.prisma.faculties.count({ where: { tenant_id: tenantId } }),
        this.prisma.departments.count({ where: { tenant_id: tenantId } }),
        this.prisma.programs.count({ where: { tenant_id: tenantId } }),
        this.prisma.courses.count({ where: { tenant_id: tenantId } }),
      ]);

    return {
      students,
      staff,
      faculties,
      departments,
      programs,
      courses,
    };
  }

  async getFaculties(tenantId: string) {
    const faculties = await this.prisma.faculties.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: {
        id: true,
        faculty_name: true,
        faculty_code: true,
        is_active: true,
        dean_id: true,
        description: true,
        established_year: true,
        created_at: true,
        updated_at: true,
        staff: {
          select: {
            users: {
              select: {
                first_name: true,
                last_name: true,
              },
            },
          },
        },
      },
      orderBy: { faculty_name: 'asc' },
      take: 100,
    });

    return faculties.map((f) => ({
      id: f.id,
      name: f.faculty_name,
      code: f.faculty_code,
      is_active: f.is_active,
      dean_id: f.dean_id,
      description: f.description,
      established_year: f.established_year,
      dean: f.staff?.users
        ? {
            first_name: f.staff.users.first_name ?? '',
            last_name: f.staff.users.last_name ?? '',
          }
        : null,
      created_at: f.created_at,
      updated_at: f.updated_at,
    }));
  }

  async getFacultyById(tenantId: string, id: string) {
    const faculty = await this.prisma.faculties.findFirst({
      where: { id, tenant_id: tenantId },
      select: {
        id: true,
        faculty_name: true,
        faculty_code: true,
        is_active: true,
        dean_id: true,
        description: true,
        established_year: true,
        created_at: true,
        updated_at: true,
        staff: {
          select: {
            users: {
              select: {
                first_name: true,
                last_name: true,
              },
            },
          },
        },
      },
    });

    if (!faculty) {
      throw new NotFoundException(`Faculty with ID ${id} not found`);
    }

    return {
      id: faculty.id,
      name: faculty.faculty_name,
      code: faculty.faculty_code,
      is_active: faculty.is_active,
      dean_id: faculty.dean_id,
      description: faculty.description,
      established_year: faculty.established_year,
      dean: faculty.staff?.users
        ? {
            first_name: faculty.staff.users.first_name ?? '',
            last_name: faculty.staff.users.last_name ?? '',
          }
        : null,
      created_at: faculty.created_at,
      updated_at: faculty.updated_at,
    };
  }

  async createFaculty(tenantId: string, data: CreateFacultyDto) {
    // Resolve organization_id from the first organization in the tenant
    const org = await this.prisma.organizations.findFirst({
      where: { tenant_id: tenantId },
      select: { id: true },
    });

    if (!org) {
      throw new NotFoundException(
        'No organization found for this tenant. Please create an organization first.',
      );
    }

    const organizationId = org.id;

    // Check for duplicate code within tenant/organization
    const existing = await this.prisma.faculties.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        faculty_code: data.faculty_code.toUpperCase(),
      },
    });

    if (existing) {
      throw new ConflictException(
        `Faculty with code ${data.faculty_code} already exists`,
      );
    }

    const faculty = await this.prisma.faculties.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        faculty_name: data.faculty_name.trim(),
        faculty_code: data.faculty_code.toUpperCase().trim(),
        dean_id: data.dean_id || null,
        description: data.description?.trim() || null,
        established_year: data.established_year || null,
        is_active: true,
      },
      select: {
        id: true,
        faculty_name: true,
        faculty_code: true,
        is_active: true,
        dean_id: true,
        description: true,
        established_year: true,
        created_at: true,
        updated_at: true,
      },
    });

    return {
      id: faculty.id,
      name: faculty.faculty_name,
      code: faculty.faculty_code,
      is_active: faculty.is_active,
      dean_id: faculty.dean_id,
      description: faculty.description,
      established_year: faculty.established_year,
      dean: null,
      created_at: faculty.created_at,
      updated_at: faculty.updated_at,
    };
  }

  async updateFaculty(tenantId: string, id: string, data: UpdateFacultyDto) {
    // Verify faculty exists and belongs to tenant
    const faculty = await this.prisma.faculties.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!faculty) {
      throw new NotFoundException(`Faculty with ID ${id} not found`);
    }

    // If updating code, check for duplicates
    if (data.faculty_code && data.faculty_code !== faculty.faculty_code) {
      const existing = await this.prisma.faculties.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: faculty.organization_id,
          faculty_code: data.faculty_code.toUpperCase(),
          id: { not: id },
        },
      });

      if (existing) {
        throw new ConflictException(
          `Faculty with code ${data.faculty_code} already exists`,
        );
      }
    }

    const updated = await this.prisma.faculties.update({
      where: { id },
      data: {
        ...(data.faculty_name !== undefined && {
          faculty_name: data.faculty_name.trim(),
        }),
        ...(data.faculty_code !== undefined && {
          faculty_code: data.faculty_code.toUpperCase().trim(),
        }),
        ...(data.dean_id !== undefined && { dean_id: data.dean_id }),
        ...(data.description !== undefined && {
          description: data.description?.trim() || null,
        }),
        ...(data.established_year !== undefined && {
          established_year: data.established_year,
        }),
        ...(data.is_active !== undefined && { is_active: data.is_active }),
        updated_at: new Date(),
      },
      select: {
        id: true,
        faculty_name: true,
        faculty_code: true,
        is_active: true,
        dean_id: true,
        description: true,
        established_year: true,
        created_at: true,
        updated_at: true,
        staff: {
          select: {
            users: {
              select: {
                first_name: true,
                last_name: true,
              },
            },
          },
        },
      },
    });

    return {
      id: updated.id,
      name: updated.faculty_name,
      code: updated.faculty_code,
      is_active: updated.is_active,
      dean_id: updated.dean_id,
      description: updated.description,
      established_year: updated.established_year,
      dean: updated.staff?.users
        ? {
            first_name: updated.staff.users.first_name ?? '',
            last_name: updated.staff.users.last_name ?? '',
          }
        : null,
      created_at: updated.created_at,
      updated_at: updated.updated_at,
    };
  }

  async deleteFaculty(tenantId: string, id: string) {
    // Verify faculty exists and belongs to tenant
    const faculty = await this.prisma.faculties.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        academic_departments: { take: 1 },
      },
    });

    if (!faculty) {
      throw new NotFoundException(`Faculty with ID ${id} not found`);
    }

    // Check if faculty has associated departments
    if (faculty.academic_departments.length > 0) {
      throw new ConflictException(
        'Cannot delete faculty with associated departments. Remove departments first.',
      );
    }

    await this.prisma.faculties.deleteMany({
      where: { id, tenant_id: tenantId },
    });

    return { success: true, message: 'Faculty deleted successfully' };
  }

  async getPotentialDeans(tenantId: string) {
    const staff = await this.prisma.staff.findMany({
      where: {
        tenant_id: tenantId,
        employment_status: 'active',
      },
      select: {
        id: true,
        users: {
          select: {
            first_name: true,
            last_name: true,
          },
        },
      },
      orderBy: {
        users: {
          last_name: 'asc',
        },
      },
      take: 100,
    });

    return staff.map((s) => ({
      id: s.id,
      first_name: s.users?.first_name ?? '',
      last_name: s.users?.last_name ?? '',
    }));
  }

  async getVCAnnouncements(tenantId: string) {
    return this.prisma.announcements.findMany({
      where: {
        tenant_id: tenantId,
        target_audience: { in: ['all', 'staff', 'students'] },
      },
      orderBy: { created_at: 'desc' },
      take: 5,
    });
  }

  // Dean Stats
  async getDeanStats(tenantId: string) {
    const [departmentsCount, lecturersCount, studentsCount, coursesCount] =
      await Promise.all([
        this.prisma.departments.count({ where: { tenant_id: tenantId } }),
        this.prisma.staff.count({
          where: { tenant_id: tenantId, employee_type: 'teacher' },
        }),
        this.prisma.students.count({ where: { tenant_id: tenantId } }),
        this.prisma.courses.count({ where: { tenant_id: tenantId } }),
      ]);

    return {
      departments: departmentsCount,
      lecturers: lecturersCount,
      students: studentsCount,
      courses: coursesCount,
    };
  }

  async getDeanDepartments(tenantId: string) {
    return this.prisma.departments.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true, code: true, is_active: true },
      take: 100,
    });
  }

  async getDeanCourseSections(tenantId: string) {
    return this.prisma.course_sections.findMany({
      where: { tenant_id: tenantId },
      include: {
        university_courses: {
          select: { name: true, code: true },
        },
        users: {
          select: { email: true },
        },
      },
      take: 10,
      orderBy: { created_at: 'desc' },
    });
  }

  // Lecturer Stats
  async getLecturerStats(tenantId: string, userId: string) {
    const sections = await this.prisma.course_sections.findMany({
      where: {
        tenant_id: tenantId,
        instructor_id: userId,
      },
      include: {
        _count: {
          select: { course_enrollments: true },
        },
      },
      take: 100,
    });

    const myCourses = sections.length;
    const totalStudents = sections.reduce(
      (acc, section) => acc + section._count.course_enrollments,
      0,
    );

    // Placeholder for pending grades logic - assuming we count enrollments without final grades
    const pendingGrades = await this.prisma.course_enrollments.count({
      where: {
        course_sections: {
          instructor_id: userId,
          tenant_id: tenantId,
        },
        final_grade: null,
      },
    });

    // Placeholder for upcoming classes - referencing timetable entries if they existed, or just mock 0 for now
    // Since timetable_entries links to class_sections, we could check day of week/time.
    // For simplicity/robustness, we'll return a count of active sections as proxy or 0 for now to avoid complex date logic in this step.
    const upcomingClasses = await this.prisma.timetable_entries.count({
      where: {
        class_sections: {
          class_teacher_id: userId,
        },
        // Simple check for today's entries could be added here
      },
    });

    return {
      myCourses,
      totalStudents,
      pendingGrades,
      upcomingClasses,
    };
  }

  async getLecturerCourses(tenantId: string, userId: string) {
    return this.prisma.course_sections.findMany({
      where: {
        tenant_id: tenantId,
        instructor_id: userId,
      },
      include: {
        university_courses: {
          select: {
            name: true,
            code: true,
            credits: true,
          },
        },
        course_enrollments: {
          take: 5,
          include: {
            students: {
              select: {
                first_name: true,
                last_name: true,
                admission_number: true,
              },
            },
          },
        },
      },
      take: 100,
    });
  }

  // Registrar Stats
  async getRegistrarStats(tenantId: string) {
    const [totalStudents, activeEnrollments, transcriptRequests] =
      await Promise.all([
        this.prisma.students.count({ where: { tenant_id: tenantId } }),
        this.prisma.student_enrollments.count({ where: { status: 'active' } }),
        this.prisma.transcript_requests.count({
          where: { tenant_id: tenantId, status: 'pending' },
        }),
      ]);

    return {
      totalStudents,
      activeEnrollments: activeEnrollments || 0,
      pendingApplications: 0, // Placeholder
      transcriptRequests,
    };
  }

  async getRecentStudents(tenantId: string) {
    const students = await this.prisma.students.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 10,
      select: {
        id: true,
        first_name: true,
        last_name: true,
        admission_number: true,
        current_status: true,
        created_at: true,
      },
    });

    return students.map((s) => ({
      id: s.id,
      first_name: s.first_name,
      last_name: s.last_name,
      admission_number: s.admission_number,
      status: s.current_status,
      created_at: s.created_at,
    }));
  }

  async getTranscriptRequests(tenantId: string) {
    return this.prisma.transcript_requests.findMany({
      where: { tenant_id: tenantId },
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
        users_transcript_requests_requested_byTousers: {
          select: { email: true },
        },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  // DVC Stats
  async getDVCStats(tenantId: string) {
    const [faculties, departments, research, thesis] = await Promise.all([
      this.prisma.faculties.count({ where: { tenant_id: tenantId } }),
      this.prisma.departments.count({ where: { tenant_id: tenantId } }),
      this.prisma.research_projects.count({ where: { tenant_id: tenantId } }),
      this.prisma.thesis_submissions.count({ where: { tenant_id: tenantId } }),
    ]);

    return {
      faculties,
      departments,
      researchProjects: research,
      thesisSubmissions: thesis,
    };
  }

  // DVC Faculties
  async getDVCFaculties(tenantId: string) {
    const faculties = await this.prisma.faculties.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: {
        id: true,
        faculty_name: true,
        faculty_code: true,
        is_active: true,
      },
      take: 100,
    });
    return faculties.map((f) => ({
      id: f.id,
      name: f.faculty_name,
      code: f.faculty_code,
      is_active: f.is_active,
    }));
  }

  // Research Projects
  async getResearchProjects(tenantId: string) {
    const projects = await this.prisma.research_projects.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 10,
      select: {
        id: true,
        title: true,
        status: true,
        proposal_date: true,
        submission_date: true,
      },
    });

    return projects.map((p) => ({
      ...p,
      start_date: p.proposal_date,
      end_date: p.submission_date,
      funding_amount: 0,
    }));
  }

  // Thesis Submissions
  async getThesisSubmissions(tenantId: string) {
    return this.prisma.thesis_submissions.findMany({
      where: { tenant_id: tenantId },
      include: {
        students: {
          select: { first_name: true, last_name: true },
        },
        academic_programs: {
          select: { name: true },
        },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  // Chair Stats
  async getDeptChairStats(tenantId: string) {
    const [courses, sections, staff, students] = await Promise.all([
      this.prisma.courses.count({ where: { tenant_id: tenantId } }),
      Promise.resolve(0), // sections stub
      this.prisma.staff.count({ where: { tenant_id: tenantId } }),
      this.prisma.students.count({
        where: { tenant_id: tenantId, current_status: 'active' },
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
      where: { tenant_id: tenantId },
      select: {
        id: true,
        user_id: true,
        users: { select: { email: true } },
      },
      take: 100,
    });
  }

  // ===========================================================================
  // Academic Departments CRUD
  // ===========================================================================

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

    if (!department) {
      throw new NotFoundException(`Department with ID ${id} not found`);
    }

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

  async createDepartment(
    tenantId: string,
    data: {
      name: string;
      code: string;
      faculty_id: string;
      description?: string;
      chair_id?: string;
    },
  ) {
    // Verify faculty exists and belongs to tenant
    const faculty = await this.prisma.faculties.findFirst({
      where: { id: data.faculty_id, tenant_id: tenantId },
    });

    if (!faculty) {
      throw new NotFoundException(
        `Faculty with ID ${data.faculty_id} not found`,
      );
    }

    // Check for duplicate code within tenant
    const existing = await this.prisma.academic_departments.findFirst({
      where: {
        tenant_id: tenantId,
        code: data.code.toUpperCase(),
      },
    });

    if (existing) {
      throw new ConflictException(
        `Department with code ${data.code} already exists`,
      );
    }

    const department = await this.prisma.academic_departments.create({
      data: {
        tenant_id: tenantId,
        faculty_id: data.faculty_id,
        name: data.name.trim(),
        code: data.code.toUpperCase().trim(),
        description: data.description?.trim() || null,
        chair_id: data.chair_id || null,
        is_active: true,
      },
      include: {
        faculties: { select: { faculty_name: true } },
      },
    });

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
      chair: null,
      created_at: department.created_at,
      updated_at: department.updated_at,
    };
  }

  async updateDepartment(
    tenantId: string,
    id: string,
    data: {
      name?: string;
      code?: string;
      faculty_id?: string;
      description?: string;
      chair_id?: string | null;
      is_active?: boolean;
    },
  ) {
    // Verify department exists and belongs to tenant
    const existing = await this.prisma.academic_departments.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!existing) {
      throw new NotFoundException(`Department with ID ${id} not found`);
    }

    // If updating faculty, verify it exists
    if (data.faculty_id) {
      const faculty = await this.prisma.faculties.findFirst({
        where: { id: data.faculty_id, tenant_id: tenantId },
      });
      if (!faculty) {
        throw new NotFoundException(
          `Faculty with ID ${data.faculty_id} not found`,
        );
      }
    }

    // Check for duplicate code if code is being updated
    if (data.code && data.code.toUpperCase() !== existing.code) {
      const duplicate = await this.prisma.academic_departments.findFirst({
        where: {
          tenant_id: tenantId,
          code: data.code.toUpperCase(),
          NOT: { id },
        },
      });

      if (duplicate) {
        throw new ConflictException(
          `Department with code ${data.code} already exists`,
        );
      }
    }

    const updated = await this.prisma.academic_departments.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name.trim() }),
        ...(data.code && { code: data.code.toUpperCase().trim() }),
        ...(data.faculty_id && { faculty_id: data.faculty_id }),
        ...(data.description !== undefined && {
          description: data.description?.trim() || null,
        }),
        ...(data.chair_id !== undefined && { chair_id: data.chair_id }),
        ...(data.is_active !== undefined && { is_active: data.is_active }),
        updated_at: new Date(),
      },
      include: {
        faculties: { select: { faculty_name: true } },
        users_academic_departments_chair_idTousers: {
          select: { first_name: true, last_name: true },
        },
      },
    });

    return {
      id: updated.id,
      name: updated.name,
      code: updated.code,
      description: updated.description,
      faculty_id: updated.faculty_id,
      chair_id: updated.chair_id,
      is_active: updated.is_active,
      faculty: updated.faculties
        ? { name: updated.faculties.faculty_name }
        : null,
      chair: updated.users_academic_departments_chair_idTousers
        ? {
            first_name:
              updated.users_academic_departments_chair_idTousers.first_name ??
              '',
            last_name:
              updated.users_academic_departments_chair_idTousers.last_name ??
              '',
          }
        : null,
      created_at: updated.created_at,
      updated_at: updated.updated_at,
    };
  }

  async deleteDepartment(tenantId: string, id: string) {
    // Verify department exists and belongs to tenant
    const existing = await this.prisma.academic_departments.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!existing) {
      throw new NotFoundException(`Department with ID ${id} not found`);
    }

    // Check for associated programs or courses
    const [programCount, courseCount] = await Promise.all([
      this.prisma.academic_programs.count({
        where: { department_id: id },
      }),
      this.prisma.university_courses.count({
        where: { department_id: id },
      }),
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

  async getFacultiesSimple(tenantId: string) {
    const faculties = await this.prisma.faculties.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: { id: true, faculty_name: true },
      orderBy: { faculty_name: 'asc' },
      take: 100,
    });

    return faculties.map((f) => ({
      id: f.id,
      name: f.faculty_name,
    }));
  }
}
