import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GradesCrudService } from './grades-crud.service';

const pct = (g: {
  percentage: unknown;
  marks_obtained: unknown;
  max_marks: number;
}) =>
  g.percentage != null
    ? Number(g.percentage)
    : g.max_marks > 0
      ? (Number(g.marks_obtained) / g.max_marks) * 100
      : 0;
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
  async gradeCard(userId: string, studentId: string) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return { subjects: [], overallAverage: 0 };
    const grades = await this.prisma.grades.findMany({
      where: { deleted_at: null, student_id: studentId, tenant_id: tenantId },
      select: {
        subject_id: true,
        percentage: true,
        marks_obtained: true,
        max_marks: true,
        subjects: { select: { name: true } },
      },
      take: 1000,
    });
    const ranges = await this.crud.loadGradeRanges(tenantId);
    const bySubject = new Map<
      string,
      { name: string; sum: number; n: number }
    >();
    for (const g of grades) {
      const e = bySubject.get(g.subject_id) ?? {
        name: g.subjects?.name ?? 'Subject',
        sum: 0,
        n: 0,
      };
      e.sum += pct(g);
      e.n += 1;
      bySubject.set(g.subject_id, e);
    }
    const subjects = [...bySubject.values()].map((e) => {
      const score = round2(e.sum / e.n);
      return {
        name: e.name,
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
  async subjectPerformance(userId: string, studentId: string) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return [];
    const grades = await this.prisma.grades.findMany({
      where: { deleted_at: null, student_id: studentId, tenant_id: tenantId },
      select: {
        subject_id: true,
        term_id: true,
        class_section_id: true,
        percentage: true,
        marks_obtained: true,
        max_marks: true,
        subjects: { select: { name: true } },
      },
      take: 1000,
    });
    if (!grades.length) return [];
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
      { name: string; classSection: string; slots: number[][]; all: number[] }
    >();
    for (const g of grades) {
      const e = bySubject.get(g.subject_id) ?? {
        name: g.subjects?.name ?? 'Subject',
        classSection: g.class_section_id,
        slots: [[], [], []],
        all: [],
      };
      const p = pct(g);
      e.all.push(p);
      const slot = termSlot.get(g.term_id);
      if (slot != null && slot < 3) e.slots[slot].push(p);
      bySubject.set(g.subject_id, e);
    }

    const avg = (a: number[]) =>
      a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;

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
      const overall = avg(e.all) ?? 0;
      result.push({
        subject: e.name,
        term1: e.slots[0].length ? round2(avg(e.slots[0])!) : null,
        term2: e.slots[1].length ? round2(avg(e.slots[1])!) : null,
        term3: e.slots[2].length ? round2(avg(e.slots[2])!) : null,
        average: round2(overall),
        grade: this.crud.calculateLetterGrade(overall, ranges),
        position: positionOf(subjectId, e.classSection, overall),
      });
    }
    return result;
  }
}
