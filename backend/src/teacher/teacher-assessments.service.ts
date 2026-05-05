import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { TeacherClassesService } from './teacher-classes.service';
import { TeacherGradesService } from './teacher-grades.service';

@Injectable()
export class TeacherAssessmentsService {
  constructor(
    private prisma: PrismaService,
    private classesService: TeacherClassesService,
    private gradesService: TeacherGradesService,
  ) {}

  async getLMSStats(userId: string, tenantId: string) {
    const assignments = await this.prisma.lms_assignments.count({
      where: { created_by: userId, tenant_id: tenantId },
    });
    const pendingSubmissions = await this.prisma.assignment_submissions.count({
      where: {
        lms_assignments: { created_by: userId, tenant_id: tenantId },
        status: 'pending',
      },
    });
    return { assignments, pendingSubmissions, forumPosts: 0, materials: 0 };
  }

  async getTeacherAssignments(userId: string, tenantId: string) {
    return this.prisma.lms_assignments.findMany({
      where: { created_by: userId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      include: {
        classes: { select: { name: true } },
        subjects: { select: { name: true } },
      },
      take: 100,
    });
  }

  getTeacherMaterials(_userId: string): unknown[] {
    return [];
  }

  async getRecentAssignments(userId: string, tenantId: string, limit = 5) {
    return this.prisma.lms_assignments.findMany({
      where: { created_by: userId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: limit,
    });
  }

  async getRecentSubmissions(userId: string, tenantId: string, limit = 10) {
    return this.prisma.assignment_submissions.findMany({
      where: { lms_assignments: { created_by: userId, tenant_id: tenantId } },
      orderBy: { submitted_at: 'desc' },
      take: limit,
      include: {
        lms_assignments: { select: { title: true } },
        students: { include: { profiles: { select: { full_name: true } } } },
      },
    });
  }

  async getHomework(userId: string, tenantId: string, classId?: string) {
    const where: Prisma.lms_assignmentsWhereInput = {
      created_by: userId,
      tenant_id: tenantId,
    };
    if (classId) where.class_id = classId;
    return this.prisma.lms_assignments.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createHomework(data: {
    title: string;
    description?: string;
    class_id: string;
    subject_id: string;
    due_date?: string;
    created_by: string;
    tenant_id: string;
  }) {
    return this.prisma.lms_assignments.create({
      data: {
        title: data.title,
        description: data.description ?? '',
        class_id: data.class_id,
        subject_id: data.subject_id,
        due_date: data.due_date ? new Date(data.due_date) : null,
        created_by: data.created_by,
        tenant_id: data.tenant_id,
      },
    });
  }

  async getTeacherAssessments(userId: string, tenantId: string) {
    const staff = await this.classesService.getStaffRecord(userId, tenantId);
    if (!staff) return [];
    return this.prisma.assessments.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      include: {
        classes: { select: { name: true } },
        subjects: { select: { name: true } },
      },
      take: 100,
    });
  }

  async createAssessment(data: {
    title: string;
    type: string;
    class_id: string;
    subject_id: string;
    date?: string;
    max_marks?: number;
    tenant_id: string;
    term_id?: string;
  }) {
    return this.prisma.assessments.create({
      data: {
        name: data.title,
        type: data.type,
        class_section_id: data.class_id,
        subject_id: data.subject_id,
        due_date: data.date ? new Date(data.date) : null,
        max_marks: data.max_marks ?? 100,
        tenant_id: data.tenant_id,
        term_id: data.term_id,
      },
    });
  }

  async deleteAssessment(assessmentId: string, tenantId: string) {
    return this.prisma.assessments.deleteMany({
      where: { id: assessmentId, tenant_id: tenantId },
    });
  }

  async getAssessmentDetail(assessmentId: string, tenantId: string) {
    return this.prisma.assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
      include: {
        classes: { select: { name: true } },
        subjects: { select: { name: true } },
      },
    });
  }

  async getTermAssessments(tenantId: string) {
    return this.prisma.assessments.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, term_id: true, name: true, type: true },
      take: 100,
    });
  }

  async getClassStudentCount(classId: string, tenantId: string) {
    return this.prisma.student_enrollments.count({
      where: {
        class_section_id: classId,
        tenant_id: tenantId,
        status: 'enrolled',
      },
    });
  }

  // ── Delegated to TeacherGradesService ──

  getClassGrades(
    classId: string,
    subjectId: string,
    tenantId: string,
    termId?: string,
  ) {
    return this.gradesService.getClassGrades(
      classId,
      subjectId,
      tenantId,
      termId,
    );
  }

  getAssessmentRoster(assessmentId: string, tenantId: string) {
    return this.gradesService.getAssessmentRoster(assessmentId, tenantId);
  }

  saveGrades(
    assessmentId: string,
    grades: { student_id: string; marks: number; grade?: string }[],
    enteredBy: string,
    tenantId: string,
  ) {
    return this.gradesService.saveGrades(
      assessmentId,
      grades,
      enteredBy,
      tenantId,
    );
  }

  getGradeStatus(classId: string, subjectId: string, tenantId: string) {
    return this.gradesService.getGradeStatus(classId, subjectId, tenantId);
  }

  getCATs(classId: string, termId: string, tenantId: string) {
    return this.gradesService.getCATs(classId, termId, tenantId);
  }

  getAssignmentStats(userId: string, tenantId: string) {
    return this.gradesService.getAssignmentStats(userId, tenantId);
  }
}
