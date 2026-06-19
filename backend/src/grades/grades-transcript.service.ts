import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { GradesCrudService } from './grades-crud.service';

// Transcript generation extracted from GradesReportsService for Q-10.
// Both report-card and transcript flows reason over a student's grade
// history, but they shape the output differently (single-term snapshot
// vs cross-term cumulative) and have distinct downstream consumers.
// Keeping each one focused makes the per-row math easier to read.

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
export class GradesTranscriptService {
  constructor(
    private prisma: PrismaService,
    private gradesCrud: GradesCrudService,
  ) {}

  async generateTranscript(studentId: string, tenantId: string) {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      include: {
        student_enrollments: {
          where: { deleted_at: null },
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
      where: { deleted_at: null, student_id: studentId, tenant_id: tenantId },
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
