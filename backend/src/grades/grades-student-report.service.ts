import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GradesCrudService } from './grades-crud.service';
import { learnerOrganizationId } from './grades-scale.helper';
import {
  queryGradeCardAverages,
  querySubjectTermCells,
} from './grades-student-report.helper';
import {
  assertStudentGradeAccess,
  type GradeReadCaller,
} from './grades-read-authorization.helper';

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Per-student grade summaries for the parent/student portal: a subject grade
 * card and a per-term subject-performance breakdown. Tenant is resolved from
 * the caller; reads are tenant-scoped.
 *
 * FR-001 / US-01.1: no class position or rank is computed or returned; a
 * ranking needs its own separate accepted operation and none is accepted.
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
    const ranges = await this.crud.loadGradeRanges(
      tenantId,
      await learnerOrganizationId(this.prisma, tenantId, studentId),
    );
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

  /** Per-subject term1/2/3 + average + grade (no class position — FR-001). */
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
    const ranges = await this.crud.loadGradeRanges(
      tenantId,
      await learnerOrganizationId(this.prisma, tenantId, studentId),
    );
    // Order terms so they map to term1/2/3 slots.
    const terms = await this.prisma.terms.findMany({
      where: { tenant_id: tenantId, retired_at: null },
      select: { id: true },
      orderBy: { start_date: 'asc' },
      take: 12,
    });
    const termSlot = new Map(terms.map((t, i) => [t.id, i]));

    const bySubject = new Map<
      string,
      {
        name: string;
        slotSum: number[];
        slotN: number[];
        allSum: number;
        allN: number;
      }
    >();
    for (const c of cells) {
      const e = bySubject.get(c.subject_id) ?? {
        name: c.name ?? 'Subject',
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

    const result = [];
    for (const e of bySubject.values()) {
      const overall = e.allN ? e.allSum / e.allN : 0;
      result.push({
        subject: e.name,
        term1: e.slotN[0] ? round2(e.slotSum[0] / e.slotN[0]) : null,
        term2: e.slotN[1] ? round2(e.slotSum[1] / e.slotN[1]) : null,
        term3: e.slotN[2] ? round2(e.slotSum[2] / e.slotN[2]) : null,
        average: round2(overall),
        grade: this.crud.calculateLetterGrade(overall, ranges),
      });
    }
    return result;
  }
}
