import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAssessmentSoftDeleteSchema } from '../assessments/assessment-soft-delete.proxy';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { GradesCrudService } from './grades-crud.service';
import {
  aggregateTranscriptHistory,
  TranscriptTermEntry,
} from './grades-transcript-aggregation.helper';
import {
  assertStudentGradeAccess,
  type GradeReadCaller,
} from './grades-read-authorization.helper';
import {
  assertWeightsComplete,
  type AssessmentWithoutWeight,
} from './grades-average.helper';
import { labelLegacyTranscriptProjection } from './grades-transcript-unofficial-label.helper';

// Transcript generation extracted from GradesReportsService for Q-10.
// Both report-card and transcript flows reason over a student's grade
// history, but they shape the output differently (single-term snapshot
// vs cross-term cumulative) and have distinct downstream consumers.
// Keeping each one focused makes the per-row math easier to read.
//
// FR-014 / BR-05: this on-the-fly projection is NOT an official artifact. It
// has no issuer, signature or issuance record, so every response is labelled
// authenticity 'unofficial', scope 'interim' with its exact as-of boundary,
// and carries no seal or issuance reference. Official transcripts come only
// from signed issuance (FR-015).

@Injectable()
export class GradesTranscriptService {
  constructor(
    private prisma: PrismaService,
    private gradesCrud: GradesCrudService,
  ) {}

  async generateTranscript(
    studentId: string,
    tenantId: string,
    caller?: GradeReadCaller,
  ) {
    if (caller) {
      await assertStudentGradeAccess(this.prisma, tenantId, studentId, caller);
    }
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
    // the transcript. The aggregate now applies assessment weights to each
    // grade percentage; otherwise 10/10@30 + 50/100@70 was reported as 54.55%
    // instead of 65%. Only verified grades or grades on a tenant-bound released
    // assessment enter this unofficial interim projection. Retained historical
    // grades stay eligible; there is deliberately no students.deleted_at join.
    const rows = await requireAssessmentSoftDeleteSchema(() =>
      this.prisma.$queryRaw<
        Array<{
          term_id: string;
          subject_id: string;
          subject_name: string | null;
          subject_code: string | null;
          total_points: Prisma.Decimal | number | string | null;
          total_max: Prisma.Decimal | number | string | null;
          weighted_count?: bigint | number | null;
          unweighted?: AssessmentWithoutWeight[] | null;
        }>
      >(Prisma.sql`
      SELECT g.term_id AS term_id,
             g.subject_id AS subject_id,
             s.name AS subject_name,
             s.code AS subject_code,
             SUM(
               CASE WHEN g.max_marks > 0
                 THEN (g.marks_obtained::numeric / g.max_marks::numeric)
                      * COALESCE(a.weight, 1)::numeric
                 ELSE 0
               END
             ) AS total_points,
             SUM(
               CASE WHEN g.max_marks > 0
                 THEN COALESCE(a.weight, 1)::numeric
                 ELSE 0
               END
             ) AS total_max,
             COUNT(*) FILTER (WHERE g.max_marks > 0 AND a.weight IS NOT NULL) AS weighted_count,
             JSONB_AGG(DISTINCT JSONB_BUILD_OBJECT('assessment_id', a.id, 'name', a.name))
               FILTER (WHERE g.max_marks > 0 AND a.weight IS NULL) AS unweighted
      FROM grades g
      JOIN assessments a
        ON a.id = g.assessment_id
       AND a.tenant_id = g.tenant_id
       AND a.deleted_at IS NULL
      LEFT JOIN subjects s ON s.id = g.subject_id
      WHERE g.tenant_id = ${tenantId}::uuid
        AND g.student_id = ${studentId}::uuid
        AND g.deleted_at IS NULL
        AND (g.verified_at IS NOT NULL OR a.status = 'released')
        AND g.term_id IS NOT NULL
        AND g.subject_id IS NOT NULL
      GROUP BY g.term_id, g.subject_id, s.name, s.code
      ORDER BY MIN(g.created_at) ASC
    `),
    );

    // termIds only feeds the follow-up terms lookup for name/start_date.
    const termIds = [...new Set(rows.map((r) => r.term_id))];
    // INV-TRUTH-004: terms.id is unique, so this final lookup is exactly bounded
    // by the complete aggregate's IN-list; a fixed 100 cap made later rows fail
    // the termMap check and silently disappear from the transcript.
    const terms = termIds.length
      ? await this.prisma.terms.findMany({
          where: { id: { in: termIds }, tenant_id: tenantId },
          take: termIds.length,
        })
      : [];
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
              totalPoints: Prisma.Decimal;
              totalMax: Prisma.Decimal;
            }
          >(),
        });
      }
      // grades-3 sweep: COALESCE(weight, 1) is the all-null equal-weight rule;
      // a subject mixing weighted and unweighted assessments is refused.
      assertWeightsComplete(
        Number(row.weighted_count ?? 0),
        row.unweighted ?? [],
      );
      const termEntry = transcript.get(row.term_id)!;
      // Legacy internal aliases now hold weighted-fraction sum + total weight.
      termEntry.subjects.set(row.subject_id, {
        name: row.subject_name,
        code: row.subject_code,
        totalPoints: new Prisma.Decimal(row.total_points ?? 0),
        totalMax: new Prisma.Decimal(row.total_max ?? 0),
      });
    }

    const gradeRanges = await this.gradesCrud.loadGradeRanges(
      tenantId,
      student.organization_id,
    );
    const { history, cumulativeAverage } = aggregateTranscriptHistory(
      transcript,
      (percentage) =>
        this.gradesCrud.calculateLetterGrade(percentage, gradeRanges),
    );

    // generatedAt is the as-of boundary stated in labels.as_of.
    return labelLegacyTranscriptProjection({
      student,
      generatedAt: new Date(),
      history,
      cumulativeAverage,
    });
  }
}
