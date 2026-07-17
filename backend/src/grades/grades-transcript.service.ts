import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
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

    // Aggregate the FULL grade set DB-side. The old findMany take:1000 +
    // orderBy created_at ASC silently dropped the most RECENT terms for a
    // long-history student (>1000 grades) — their newest terms never reached
    // the transcript. SUM(marks_obtained)/SUM(max_marks) per (term, subject)
    // over every non-deleted grade with NO row cap, ordered by MIN(created_at)
    // so the original first-seen term/subject ordering is preserved. Mirrors
    // advanced-performance.getPerformanceTrends ($queryRaw GROUP BY).
    const rows = await this.prisma.$queryRaw<
      Array<{
        term_id: string;
        subject_id: string;
        subject_name: string | null;
        subject_code: string | null;
        total_points: number | null;
        total_max: number | null;
      }>
    >(Prisma.sql`
      SELECT g.term_id AS term_id,
             g.subject_id AS subject_id,
             s.name AS subject_name,
             s.code AS subject_code,
             SUM(g.marks_obtained) AS total_points,
             SUM(g.max_marks) AS total_max
      FROM grades g
      LEFT JOIN subjects s ON s.id = g.subject_id
      WHERE g.tenant_id = ${tenantId}::uuid
        AND g.student_id = ${studentId}::uuid
        AND g.deleted_at IS NULL
        AND g.term_id IS NOT NULL
        AND g.subject_id IS NOT NULL
      GROUP BY g.term_id, g.subject_id, s.name, s.code
      ORDER BY MIN(g.created_at) ASC
    `);

    // termIds only feeds the follow-up terms lookup for name/start_date.
    const termIds = [...new Set(rows.map((r) => r.term_id))];
    const terms = await this.prisma.terms.findMany({
      where: { id: { in: termIds }, tenant_id: tenantId },
      take: 100,
    });
    const termMap = new Map(terms.map((t) => [t.id, t]));

    const transcript = new Map<string, TranscriptTermEntry>();

    for (const row of rows) {
      const term = termMap.get(row.term_id);
      if (!term) continue;
      if (!transcript.has(row.term_id)) {
        transcript.set(row.term_id, {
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
      const termEntry = transcript.get(row.term_id)!;
      // One pre-aggregated row per (term, subject) — set the DB-side totals.
      termEntry.subjects.set(row.subject_id, {
        name: row.subject_name,
        code: row.subject_code,
        totalPoints: Number(row.total_points) || 0,
        totalMax: Number(row.total_max) || 0,
      });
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
