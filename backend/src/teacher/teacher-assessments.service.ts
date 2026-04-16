import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { TeacherClassesService } from './teacher-classes.service';

@Injectable()
export class TeacherAssessmentsService {
  constructor(
    private prisma: PrismaService,
    private classesService: TeacherClassesService,
  ) {}

  async getLMSStats(userId: string, tenantId: string) {
    const assignments = await this.prisma.lms_assignments.count({
      where: { created_by: userId, tenant_id: tenantId },
    });
    const pendingSubmissions = await this.prisma.assignment_submissions.count({
      where: { lms_assignments: { created_by: userId, tenant_id: tenantId }, status: 'pending' },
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

  async getClassGrades(classId: string, subjectId: string, tenantId: string, termId?: string) {
    const where: Prisma.gradesWhereInput = { class_section_id: classId, subject_id: subjectId, tenant_id: tenantId };
    if (termId) where.term_id = termId;
    return this.prisma.grades.findMany({
      where,
      include: { students: { include: { profiles: true } } },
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
    const where: Prisma.lms_assignmentsWhereInput = { created_by: userId, tenant_id: tenantId };
    if (classId) where.class_id = classId;
    return this.prisma.lms_assignments.findMany({ where, orderBy: { created_at: 'desc' }, take: 100 });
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
      include: { classes: { select: { name: true } }, subjects: { select: { name: true } } },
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
    return this.prisma.assessments.deleteMany({ where: { id: assessmentId, tenant_id: tenantId } });
  }

  async getAssessmentDetail(assessmentId: string, tenantId: string) {
    return this.prisma.assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
      include: { classes: { select: { name: true } }, subjects: { select: { name: true } } },
    });
  }

  async getAssessmentRoster(assessmentId: string, tenantId: string) {
    const assessment = await this.prisma.assessments.findFirst({
      where: { id: assessmentId, tenant_id: tenantId },
      select: { class_section_id: true },
    });
    if (!assessment?.class_section_id) return { students: [] };

    const enrollments = await this.prisma.student_enrollments.findMany({
      where: { class_section_id: assessment.class_section_id, tenant_id: tenantId, status: 'enrolled' },
      include: { students: { include: { profiles: { select: { full_name: true } } } } },
      take: 100,
    });

    const grades = await this.prisma.grades.findMany({ where: { assessment_id: assessmentId, tenant_id: tenantId }, take: 100 });
    const gradeMap = new Map(grades.map((g) => [g.student_id, g]));

    return {
      students: enrollments.map((e) => ({
        id: e.id,
        student_id: e.student_id,
        name: e.students?.profiles?.full_name ?? '',
        admission_number: e.students?.admission_number,
        marks: gradeMap.get(e.student_id)?.marks_obtained?.toNumber(),
        grade: gradeMap.get(e.student_id)?.letter_grade,
      })),
    };
  }

  async saveGrades(
    assessmentId: string,
    grades: { student_id: string; marks: number; grade?: string }[],
    enteredBy: string,
    tenantId: string,
  ) {
    const assessment = await this.prisma.assessments.findFirst({ where: { id: assessmentId, tenant_id: tenantId } });
    if (!assessment) throw new NotFoundException('Assessment not found');
    if (!assessment.term_id || !assessment.subject_id || !assessment.class_section_id) {
      throw new NotFoundException('Assessment missing required fields');
    }

    const subjectId = assessment.subject_id!;
    const termId = assessment.term_id!;
    const classSectionId = assessment.class_section_id!;

    await this.prisma.$transaction(
      grades.map((g) =>
        this.prisma.grades.upsert({
          where: { student_id_subject_id_assessment_id_term_id: { student_id: g.student_id, subject_id: subjectId, assessment_id: assessmentId, term_id: termId } },
          update: { marks_obtained: g.marks, letter_grade: g.grade },
          create: {
            student_id: g.student_id,
            assessment_id: assessmentId,
            tenant_id: assessment.tenant_id,
            subject_id: subjectId,
            term_id: termId,
            class_section_id: classSectionId,
            marks_obtained: g.marks,
            max_marks: assessment.max_marks,
            letter_grade: g.grade,
            entered_by: enteredBy,
          },
        }),
      ),
    );
    return { success: true };
  }

  async getTermAssessments(tenantId: string) {
    return this.prisma.assessments.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, term_id: true, name: true, type: true },
      take: 100,
    });
  }

  async getCATs(classId: string, termId: string, tenantId: string) {
    return this.prisma.assessments.findMany({
      where: { class_section_id: classId, term_id: termId, tenant_id: tenantId, type: 'CAT' },
      take: 100,
    });
  }

  async getGradeStatus(classId: string, subjectId: string, tenantId: string) {
    const total = await this.prisma.student_enrollments.count({
      where: { class_section_id: classId, tenant_id: tenantId, status: 'enrolled' },
    });
    const graded = await this.prisma.grades.count({
      where: { class_section_id: classId, subject_id: subjectId, tenant_id: tenantId },
    });
    return { graded, total };
  }

  async getClassStudentCount(classId: string, tenantId: string) {
    return this.prisma.student_enrollments.count({
      where: { class_section_id: classId, tenant_id: tenantId, status: 'enrolled' },
    });
  }

  async getAssignmentStats(userId: string, tenantId: string) {
    const total = await this.prisma.lms_assignments.count({ where: { created_by: userId, tenant_id: tenantId } });
    const graded = await this.prisma.assignment_submissions.count({
      where: { lms_assignments: { created_by: userId, tenant_id: tenantId }, status: 'graded' },
    });
    const pending = await this.prisma.assignment_submissions.count({
      where: { lms_assignments: { created_by: userId, tenant_id: tenantId }, status: 'pending' },
    });
    return { total, graded, pending };
  }
}
