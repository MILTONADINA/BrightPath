import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { GradesCrudService } from './grades-crud.service';

interface SubjectResult {
  subject: string | null;
  code: string | null;
  assessments: Array<{
    assessment: string;
    type: string | null | undefined;
    marks: number;
    maxMarks: number;
  }>;
  totalPoints: number;
  totalMaxMarks: number;
}

@Injectable()
export class GradesReportsService {
  constructor(
    private prisma: PrismaService,
    private gradesCrud: GradesCrudService,
  ) {}

  async generateReportCard(
    studentId: string,
    termId: string,
    tenantId: string,
  ) {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        admission_number: true,
        student_enrollments: {
          where: { term_id: termId, deleted_at: null },
          take: 1,
          select: { class_sections: { select: { id: true, name: true } } },
        },
      },
    });

    if (!student)
      throw new DomainException(
        ErrorCode.STUDENT_NOT_FOUND,
        'Student not found',
        { studentId },
      );

    const term = await this.prisma.terms.findFirst({
      where: { id: termId, tenant_id: tenantId },
    });

    const grades = await this.prisma.grades.findMany({
      where: {
        deleted_at: null,
        student_id: studentId,
        term_id: termId,
        tenant_id: tenantId,
      },
      include: {
        subjects: { select: { id: true, name: true, code: true } },
        assessments: {
          select: { id: true, name: true, type: true, max_marks: true },
        },
      },
      orderBy: { subjects: { name: 'asc' } },
      take: 1000,
    });

    const subjectResults = new Map<string, SubjectResult>();

    for (const grade of grades) {
      const subjectId = grade.subject_id;
      if (!subjectId) continue;
      if (!subjectResults.has(subjectId)) {
        subjectResults.set(subjectId, {
          subject: grade.subjects?.name ?? null,
          code: grade.subjects?.code ?? null,
          assessments: [],
          totalPoints: 0,
          totalMaxMarks: 0,
        });
      }
      const entry = subjectResults.get(subjectId)!;
      entry.assessments.push({
        assessment: grade.assessments?.name || 'Unknown',
        type: grade.assessments?.type,
        marks: Number(grade.marks_obtained),
        maxMarks: Number(grade.max_marks),
      });
      entry.totalPoints += Number(grade.marks_obtained);
      entry.totalMaxMarks += Number(grade.max_marks);
    }

    const gradeRanges = await this.gradesCrud.loadGradeRanges(tenantId);

    const reportCardSubjects = Array.from(subjectResults.values()).map(
      (subj) => {
        const percentage =
          subj.totalMaxMarks > 0
            ? (subj.totalPoints / subj.totalMaxMarks) * 100
            : 0;
        return {
          ...subj,
          percentage: Math.round(percentage * 100) / 100,
          grade: this.gradesCrud.calculateLetterGrade(percentage, gradeRanges),
        };
      },
    );

    const totalPercentage = reportCardSubjects.reduce(
      (acc, s) => acc + s.percentage,
      0,
    );
    const overallAverage =
      reportCardSubjects.length > 0
        ? Math.round((totalPercentage / reportCardSubjects.length) * 100) / 100
        : 0;

    return {
      student,
      term,
      generatedAt: new Date(),
      subjects: reportCardSubjects,
      summary: {
        average: overallAverage,
        grade: this.gradesCrud.calculateLetterGrade(
          overallAverage,
          gradeRanges,
        ),
        subjectsCount: reportCardSubjects.length,
      },
    };
  }
}
