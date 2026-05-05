import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UniversityDashboardService {
  constructor(private prisma: PrismaService) {}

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
    return { students, staff, faculties, departments, programs, courses };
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
        university_courses: { select: { name: true, code: true } },
        users: { select: { email: true } },
      },
      take: 10,
      orderBy: { created_at: 'desc' },
    });
  }

  async getLecturerStats(tenantId: string, userId: string) {
    const sections = await this.prisma.course_sections.findMany({
      where: { tenant_id: tenantId, instructor_id: userId },
      include: { _count: { select: { course_enrollments: true } } },
      take: 100,
    });
    const myCourses = sections.length;
    const totalStudents = sections.reduce(
      (acc, section) => acc + section._count.course_enrollments,
      0,
    );
    const pendingGrades = await this.prisma.course_enrollments.count({
      where: {
        course_sections: { instructor_id: userId, tenant_id: tenantId },
        final_grade: null,
      },
    });
    const upcomingClasses = await this.prisma.timetable_entries.count({
      where: { class_sections: { class_teacher_id: userId } },
    });
    return { myCourses, totalStudents, pendingGrades, upcomingClasses };
  }

  async getLecturerCourses(tenantId: string, userId: string) {
    return this.prisma.course_sections.findMany({
      where: { tenant_id: tenantId, instructor_id: userId },
      include: {
        university_courses: {
          select: { name: true, code: true, credits: true },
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
      pendingApplications: 0,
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

  async getThesisSubmissions(tenantId: string) {
    return this.prisma.thesis_submissions.findMany({
      where: { tenant_id: tenantId },
      include: {
        students: { select: { first_name: true, last_name: true } },
        academic_programs: { select: { name: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }
}
