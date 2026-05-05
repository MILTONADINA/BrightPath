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

interface TranscriptTermEntry {
  termName: string;
  startDate: Date | null;
  subjects: Map<
    string,
    {
      name: string | null | undefined;
      code: string | null | undefined;
      totalPoints: number;
      totalMax: number;
    }
  >;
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
      where: { id: studentId, tenant_id: tenantId },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        admission_number: true,
        student_enrollments: {
          where: { term_id: termId },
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
      where: { student_id: studentId, term_id: termId, tenant_id: tenantId },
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

  async generateTranscript(studentId: string, tenantId: string) {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId },
      include: {
        student_enrollments: {
          include: { class_sections: true },
          orderBy: { created_at: 'desc' },
          take: 1,
        },
      },
    });

    if (!student)
      throw new DomainException(
        ErrorCode.STUDENT_NOT_FOUND,
        'Student not found',
        { studentId },
      );

    const grades = await this.prisma.grades.findMany({
      where: { student_id: studentId, tenant_id: tenantId },
      include: { subjects: true, assessments: true },
      orderBy: { created_at: 'asc' },
      take: 1000,
    });

    const termIds = [
      ...new Set(
        grades.map((g) => g.term_id).filter((id): id is string => Boolean(id)),
      ),
    ];
    const terms = await this.prisma.terms.findMany({
      where: { id: { in: termIds }, tenant_id: tenantId },
      take: 100,
    });
    const termMap = new Map(terms.map((t) => [t.id, t]));

    const transcript = new Map<string, TranscriptTermEntry>();

    for (const grade of grades) {
      if (!grade.term_id || !grade.subject_id) continue;
      const term = termMap.get(grade.term_id);
      if (!term) continue;
      if (!transcript.has(grade.term_id)) {
        transcript.set(grade.term_id, {
          termName: term.name,
          startDate: term.start_date,
          subjects: new Map<
            string,
            {
              name: string | null | undefined;
              code: string | null | undefined;
              totalPoints: number;
              totalMax: number;
            }
          >(),
        });
      }
      const termEntry = transcript.get(grade.term_id)!;
      if (!termEntry.subjects.has(grade.subject_id)) {
        termEntry.subjects.set(grade.subject_id, {
          name: grade.subjects?.name,
          code: grade.subjects?.code,
          totalPoints: 0,
          totalMax: 0,
        });
      }
      const subjEntry = termEntry.subjects.get(grade.subject_id)!;
      subjEntry.totalPoints += Number(grade.marks_obtained);
      subjEntry.totalMax += Number(grade.max_marks);
    }

    const gradeRanges = await this.gradesCrud.loadGradeRanges(tenantId);

    const history = Array.from(transcript.entries()).map(
      ([termId, data]: [string, TranscriptTermEntry]) => {
        const subjects = Array.from(data.subjects.values()).map((s) => {
          const pct = s.totalMax > 0 ? (s.totalPoints / s.totalMax) * 100 : 0;
          return {
            subject: s.name,
            code: s.code,
            percentage: Math.round(pct * 100) / 100,
            grade: this.gradesCrud.calculateLetterGrade(pct, gradeRanges),
          };
        });
        const termAvg =
          subjects.length > 0
            ? subjects.reduce(
                (acc: number, s: { percentage: number }) => acc + s.percentage,
                0,
              ) / subjects.length
            : 0;
        return {
          termId,
          termName: data.termName,
          year: data.startDate ? new Date(data.startDate).getFullYear() : 'N/A',
          subjects,
          termAverage: Math.round(termAvg * 100) / 100,
        };
      },
    );

    return {
      student,
      generatedAt: new Date(),
      history,
      cumulativeAverage:
        history.length > 0
          ? Math.round(
              (history.reduce((a, b) => a + b.termAverage, 0) /
                history.length) *
                100,
            ) / 100
          : 0,
    };
  }
}
