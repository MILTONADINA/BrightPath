import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GradesCrudService } from './grades-crud.service';
import {
  queryGradeCardAverages,
  querySubjectTermCells,
} from './grades-student-report.helper';
import {
  currentStudentGradeWhere,
  learnerGradeVisibilityWhere,
} from './grades-learner-visibility.helper';
import {
  assertStudentGradeAccess,
  type GradeReadCaller,
} from './grades-read-authorization.helper';

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Per-student grade summaries for the parent/student portal: a subject grade
 * card and a per-term subject-performance breakdown (with class position).
 * Tenant is resolved from the caller; reads are tenant-scoped.
 */
@Injectable()
export class GradesStudentReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crud: GradesCrudService,
  ) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** { subjects: [{ name, score, grade }], overallAverage } */
  async gradeCard(
    userId: string,
    studentId: string,
    learnerOnly = false,
    caller?: GradeReadCaller,
  ) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return { subjects: [], overallAverage: 0 };
    if (caller) {
      await assertStudentGradeAccess(this.prisma, tenantId, studentId, caller);
    }
    // Per-subject mean of pct over the student's FULL history, aggregated
    // DB-side — no take:1000 cap that would bias/drop past 1000 grades.
    const rows = await queryGradeCardAverages(
      this.prisma,
      tenantId,
      studentId,
      learnerOnly,
    );
    const ranges = await this.crud.loadGradeRanges(tenantId);
    const subjects = rows.map((r) => {
      const score = round2(Number(r.avg_pct) || 0);
      return {
        name: r.name ?? 'Subject',
        score,
        grade: this.crud.calculateLetterGrade(score, ranges),
      };
    });
    const overallAverage = subjects.length
      ? round2(subjects.reduce((s, x) => s + x.score, 0) / subjects.length)
      : 0;
    return { subjects, overallAverage };
  }

  /** Per-subject term1/2/3 + average + grade + class position. */
  async subjectPerformance(
    userId: string,
    studentId: string,
    learnerOnly = false,
    caller?: GradeReadCaller,
  ) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    if (caller) {
      await assertStudentGradeAccess(this.prisma, tenantId, studentId, caller);
    }
    // Per-(subject, term, section) pct sum+count over the FULL history,
    // aggregated DB-side (no take:1000 cap). sum/count reconstruct the slot
    // averages and the row-weighted per-subject overall exactly.
    const cells = await querySubjectTermCells(
      this.prisma,
      tenantId,
      studentId,
      learnerOnly,
    );
    if (!cells.length) return [];
    const ranges = await this.crud.loadGradeRanges(tenantId);
    // Order terms so they map to term1/2/3 slots.
    const terms = await this.prisma.terms.findMany({
      where: { tenant_id: tenantId },
      select: { id: true },
      orderBy: { start_date: 'asc' },
      take: 12,
    });
    const termSlot = new Map(terms.map((t, i) => [t.id, i]));

    const bySubject = new Map<
      string,
      {
        name: string;
        classSection: string;
        slotSum: number[];
        slotN: number[];
        allSum: number;
        allN: number;
      }
    >();
    for (const c of cells) {
      const e = bySubject.get(c.subject_id) ?? {
        name: c.name ?? 'Subject',
        classSection: c.class_section_id,
        slotSum: [0, 0, 0],
        slotN: [0, 0, 0],
        allSum: 0,
        allN: 0,
      };
      const sum = Number(c.sum_pct) || 0;
      const n = Number(c.n) || 0;
      e.allSum += sum;
      e.allN += n;
      const slot = termSlot.get(c.term_id);
      if (slot != null && slot < 3) {
        e.slotSum[slot] += sum;
        e.slotN[slot] += n;
      }
      bySubject.set(c.subject_id, e);
    }

    // R68-04: batch every class-position lookup into ONE groupBy instead of one
    // grades.groupBy per subject (was an N+1 over the student's subject list).
    // Pull each classmate's per-subject average for the relevant (subject,
    // class_section) pairs once, then rank in-memory.
    const subjectIds = [...bySubject.keys()];
    const classSectionIds = [
      ...new Set([...bySubject.values()].map((e) => e.classSection)),
    ];
    const peerRows = subjectIds.length
      ? await this.prisma.grades.groupBy({
          by: ['subject_id', 'class_section_id', 'student_id'],
          where: {
            deleted_at: null,
            tenant_id: tenantId,
            subject_id: { in: subjectIds },
            class_section_id: { in: classSectionIds },
            ...learnerGradeVisibilityWhere(learnerOnly),
            ...currentStudentGradeWhere(),
          },
          _avg: { percentage: true },
        })
      : [];
    const peerAvgs = new Map<string, number[]>();
    for (const r of peerRows) {
      const k = `${r.subject_id}|${r.class_section_id}`;
      const arr = peerAvgs.get(k) ?? [];
      arr.push(Number(r._avg.percentage ?? 0));
      peerAvgs.set(k, arr);
    }
    // 1-based rank of the student's average among classmates in the subject.
    const positionOf = (sid: string, csid: string, studentAvg: number) =>
      (peerAvgs.get(`${sid}|${csid}`) ?? []).filter((x) => x > studentAvg)
        .length + 1;

    const result = [];
    for (const [subjectId, e] of bySubject) {
      const overall = e.allN ? e.allSum / e.allN : 0;
      result.push({
        subject: e.name,
        term1: e.slotN[0] ? round2(e.slotSum[0] / e.slotN[0]) : null,
        term2: e.slotN[1] ? round2(e.slotSum[1] / e.slotN[1]) : null,
        term3: e.slotN[2] ? round2(e.slotSum[2] / e.slotN[2]) : null,
        average: round2(overall),
        grade: this.crud.calculateLetterGrade(overall, ranges),
        position: positionOf(subjectId, e.classSection, overall),
      });
    }
    return result;
  }
}
