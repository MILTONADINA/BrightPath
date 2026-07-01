import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

// Grade-completeness analysis extracted from ExamsReportsService for Q-10.
// Both methods answer "for these assessments, which students/classes
// have been graded?" — `getGradeCompleteness` aggregates per
// assessment × class-section × subject; `getMissingGrades` lists the
// per-student gaps for one assessment + subject + class.

@Injectable()
export class ExamsCompletenessService {
  constructor(private prisma: PrismaService) {}

  async getGradeCompleteness(tenantId: string, termId: string) {
    const assessments = await this.prisma.assessments.findMany({
      where: { tenant_id: tenantId, term_id: termId },
      select: { id: true, name: true, type: true },
      take: 200,
    });
    if (assessments.length === 0) return [];

    const grades = await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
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
      where: {
        deleted_at: null,
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
      },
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
        deleted_at: null,
        tenant_id: tenantId,
        status: { in: ENROLLED_STATUSES },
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
        deleted_at: null,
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
}
