import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ExamsPdfService } from './exams-pdf.service';

@Injectable()
export class ExamsReportsService {
  constructor(
    private prisma: PrismaService,
    private pdfService: ExamsPdfService,
  ) {}

  async getTerms(tenantId: string) {
    return this.prisma.terms.findMany({
      where: { tenant_id: tenantId },
      take: 100,
      select: { id: true, name: true, is_current: true, number: true },
      orderBy: { number: 'asc' },
    });
  }

  async getClasses(tenantId: string) {
    return this.prisma.classes.findMany({
      where: { tenant_id: tenantId, is_active: true },
      take: 100,
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async getSubjects(tenantId: string) {
    return this.prisma.subjects.findMany({
      where: { tenant_id: tenantId },
      take: 100,
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async getClassSections(tenantId: string) {
    return this.prisma.class_sections.findMany({
      where: { tenant_id: tenantId },
      take: 100,
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async getGradeCompleteness(tenantId: string, termId: string) {
    const assessments = await this.prisma.assessments.findMany({
      where: { tenant_id: tenantId, term_id: termId },
      select: { id: true, name: true, type: true },
      take: 200,
    });
    if (assessments.length === 0) return [];

    const grades = await this.prisma.grades.findMany({
      where: {
        tenant_id: tenantId,
        assessment_id: { in: assessments.map((a) => a.id) },
      },
      select: {
        student_id: true,
        subject_id: true,
        assessment_id: true,
        class_section_id: true,
        class_sections: { select: { id: true, name: true } },
        subjects: { select: { id: true, name: true } },
      },
      take: 500,
    });
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: { tenant_id: tenantId, status: 'active' },
      select: { student_id: true, class_section_id: true },
      take: 500,
    });

    const completionMap = new Map<
      string,
      {
        assessment_id: string;
        assessment_name: string;
        assessment_type: string;
        class_section_id: string;
        class_name: string;
        subject_id: string;
        subject_name: string;
        total_students: number;
        graded_students: number;
        completion_rate: number;
        is_complete: boolean;
      }
    >();

    for (const assessment of assessments) {
      const assessmentGrades = grades.filter(
        (g) => g.assessment_id === assessment.id,
      );
      const classSubjectCombos = new Map<
        string,
        {
          classSectionId: string;
          className: string;
          subjectId: string;
          subjectName: string;
          gradedStudents: Set<string>;
        }
      >();

      for (const grade of assessmentGrades) {
        const key = `${grade.class_section_id}-${grade.subject_id}`;
        if (!classSubjectCombos.has(key)) {
          classSubjectCombos.set(key, {
            classSectionId: grade.class_section_id || '',
            className: grade.class_sections?.name || 'Unknown',
            subjectId: grade.subject_id || '',
            subjectName: grade.subjects?.name || 'Unknown',
            gradedStudents: new Set(),
          });
        }
        classSubjectCombos.get(key)?.gradedStudents.add(grade.student_id);
      }

      for (const [key, combo] of classSubjectCombos) {
        const classEnrollments = enrollments.filter(
          (e) => e.class_section_id === combo.classSectionId,
        );
        const totalStudents = classEnrollments.length || 1;
        const gradedStudents = combo.gradedStudents.size;
        const completionRate = Math.round(
          (gradedStudents / totalStudents) * 100,
        );
        completionMap.set(`${assessment.id}-${key}`, {
          assessment_id: assessment.id,
          assessment_name: assessment.name,
          assessment_type: assessment.type || 'unknown',
          class_section_id: combo.classSectionId,
          class_name: combo.className,
          subject_id: combo.subjectId,
          subject_name: combo.subjectName,
          total_students: totalStudents,
          graded_students: gradedStudents,
          completion_rate: completionRate,
          is_complete: gradedStudents >= totalStudents,
        });
      }
    }
    return Array.from(completionMap.values());
  }

  async getMissingGrades(
    tenantId: string,
    assessmentId: string,
    subjectId: string,
    classSectionId: string,
  ) {
    const enrollments = await this.prisma.student_enrollments.findMany({
      where: {
        tenant_id: tenantId,
        status: 'active',
        class_section_id: classSectionId,
      },
      select: {
        student_id: true,
        students: {
          select: {
            id: true,
            admission_number: true,
            profiles: { select: { full_name: true } },
          },
        },
      },
      take: 100,
    });
    const grades = await this.prisma.grades.findMany({
      where: {
        assessment_id: assessmentId,
        subject_id: subjectId,
        class_section_id: classSectionId,
      },
      select: { student_id: true },
      take: 100,
    });
    const gradedStudentIds = new Set(grades.map((g) => g.student_id));
    return enrollments
      .filter((e) => !gradedStudentIds.has(e.student_id))
      .map((e) => ({
        student_id: e.student_id,
        student_name: e.students?.profiles?.full_name || 'Unknown',
        admission_number: e.students?.admission_number || '',
      }));
  }

  async getExamReportStats(
    tenantId: string,
    termId: string,
    classId?: string,
    subjectId?: string,
  ) {
    const whereClause: {
      term_id: string;
      tenant_id: string;
      class_section_id?: string;
      course_id?: string;
    } = { term_id: termId, tenant_id: tenantId };
    if (classId) whereClause.class_section_id = classId;
    if (subjectId) whereClause.course_id = subjectId;
    const assessments = await this.prisma.assessments.findMany({
      where: whereClause,
      select: { id: true, max_marks: true },
      take: 100,
    });
    if (assessments.length === 0) return null;
    const grades = await this.prisma.grades.findMany({
      where: {
        assessment_id: { in: assessments.map((a) => a.id) },
        tenant_id: tenantId,
      },
      select: { marks_obtained: true, assessment_id: true },
      take: 100,
    });
    if (grades.length === 0) return null;
    const assessmentMaxMarks = new Map(
      assessments.map((a) => [a.id, Number(a.max_marks) || 100]),
    );
    const scores = grades.map((g) => {
      const score = Number(g.marks_obtained || 0);
      const total = assessmentMaxMarks.get(g.assessment_id) || 100;
      return total > 0 ? (score / total) * 100 : 0;
    });
    const average = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    const passed = scores.filter((s) => s >= 50).length;
    return {
      totalStudents: scores.length,
      averageScore: Math.round(average * 10) / 10,
      highestScore: Math.round(Math.max(...scores) * 10) / 10,
      lowestScore: Math.round(Math.min(...scores) * 10) / 10,
      passRate: Math.round((passed / scores.length) * 100),
      passed,
      failed: scores.length - passed,
    };
  }

  async generatePdfReport(
    tenantId: string,
    termId: string,
    classId?: string,
    courseId?: string,
  ) {
    const term = await this.prisma.terms.findUnique({
      where: { id: termId },
      select: { id: true, name: true },
    });
    const whereClause: {
      term_id: string;
      tenant_id: string;
      class_section_id?: string;
      course_id?: string;
    } = { term_id: termId, tenant_id: tenantId };
    if (classId) whereClause.class_section_id = classId;
    if (courseId) whereClause.course_id = courseId;
    const assessments = await this.prisma.assessments.findMany({
      where: whereClause,
      select: { id: true, name: true, type: true, max_marks: true },
      take: 100,
    });
    if (assessments.length === 0)
      return {
        data: null,
        message: 'No assessments found for the given filters',
      };
    const grades = await this.prisma.grades.findMany({
      where: {
        assessment_id: { in: assessments.map((a) => a.id) },
        tenant_id: tenantId,
      },
      take: 100,
      include: {
        students: {
          select: {
            id: true,
            admission_number: true,
            profiles: { select: { full_name: true } },
          },
        },
        subjects: { select: { id: true, name: true } },
        assessments: { select: { id: true, name: true, max_marks: true } },
      },
    });
    const assessmentMaxMarks = new Map(
      assessments.map((a) => [a.id, Number(a.max_marks) || 100]),
    );
    const scores = grades.map((g) => {
      const score = Number(g.marks_obtained || 0);
      const total = assessmentMaxMarks.get(g.assessment_id) || 100;
      return total > 0 ? (score / total) * 100 : 0;
    });
    const stats =
      scores.length > 0
        ? {
            totalStudents: scores.length,
            averageScore:
              Math.round(
                (scores.reduce((sum, s) => sum + s, 0) / scores.length) * 10,
              ) / 10,
            highestScore: Math.round(Math.max(...scores) * 10) / 10,
            lowestScore: Math.round(Math.min(...scores) * 10) / 10,
            passRate: Math.round(
              (scores.filter((s) => s >= 50).length / scores.length) * 100,
            ),
          }
        : null;
    const pdfBuffer = await this.pdfService.createExamPdf({
      term: term ? { id: term.id, name: term.name } : null,
      filters: { classId: classId ?? null, courseId: courseId ?? null },
      assessments,
      grades,
      stats,
    });
    return {
      pdf: pdfBuffer.toString('base64'),
      contentType: 'application/pdf',
      filename: `exam-report-${term?.name ?? 'unknown'}-${new Date().toISOString().slice(0, 10)}.pdf`,
      statistics: stats,
      generatedAt: new Date().toISOString(),
    };
  }
}
