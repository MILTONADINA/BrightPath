import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GradesCrudService } from './grades-crud.service';
import { learnerGradeVisibilityWhere } from './grades-learner-visibility.helper';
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
export interface StudentStatsResult {
  averagePercentage: number;
  passRate: number;
  totalAssessments: number;
  trend: 'improving' | 'declining' | 'stable';
  trendPercentage: number;
  subjectStats: {
    code: string;
    name: string;
    average: number;
    grade: string;
    count: number;
  }[];
  recentAssessments: {
    id: string;
    name: string;
    courseName: string;
    date: string;
    grade: string;
    score: number;
    totalMarks: number;
  }[];
}

/**
 * Aggregate dashboard statistics for a single student (the parent/student
 * portal StudentStatsCard): overall average, pass rate, recent-vs-prior trend,
 * per-subject performance and the latest assessment results. Tenant is resolved
 * from the caller; every read is tenant-scoped and soft-delete aware.
 */
@Injectable()
export class GradesStudentStatsService {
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

  private static empty(): StudentStatsResult {
    return {
      averagePercentage: 0,
      passRate: 0,
      totalAssessments: 0,
      trend: 'stable',
      trendPercentage: 0,
      subjectStats: [],
      recentAssessments: [],
    };
  }

  async studentStats(
    userId: string,
    studentId: string,
    termId?: string,
    learnerOnly = false,
  ): Promise<StudentStatsResult> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return GradesStudentStatsService.empty();

    const where: Prisma.gradesWhereInput = {
      deleted_at: null,
      student_id: studentId,
      tenant_id: tenantId,
      ...learnerGradeVisibilityWhere(learnerOnly),
      ...(termId ? { term_id: termId } : {}),
    };

    // totalAssessments / averagePercentage / passRate are FULL-SET aggregates
    // computed DB-side over the student's ENTIRE history — never rows.length of
    // a capped page — so a long history is not undercounted or biased. The
    // bounded DESC window (take:1000) below feeds ONLY the recent-window trend,
    // the per-subject breakdown and the latest-5 list.
    const [totalAssessments, passedCount, avgAgg, grades] = await Promise.all([
      this.prisma.grades.count({ where }),
      this.prisma.grades.count({
        where: { ...where, percentage: { gte: 50 } },
      }),
      this.prisma.grades.aggregate({ where, _avg: { percentage: true } }),
      this.prisma.grades.findMany({
        where,
        select: {
          subject_id: true,
          percentage: true,
          marks_obtained: true,
          max_marks: true,
          letter_grade: true,
          entered_at: true,
          subjects: { select: { name: true, code: true } },
          assessments: {
            select: {
              id: true,
              name: true,
              due_date: true,
              courses: { select: { course_name: true } },
            },
          },
        },
        orderBy: { entered_at: 'desc' },
        take: 1000,
      }),
    ]);
    if (!totalAssessments) return GradesStudentStatsService.empty();

    const ranges = await this.crud.loadGradeRanges(tenantId);
    const averagePercentage = round2(Number(avgAgg._avg.percentage) || 0);
    const passRate = round2((passedCount / totalAssessments) * 100);

    // Trend: most-recent half vs the older half of the bounded window
    // (grades are entered_at desc) — an explicitly recent-window signal.
    const percentages = grades.map((g) => pct(g));
    const windowLen = percentages.length;
    const recentSlice = percentages.slice(0, Math.ceil(windowLen / 2));
    const priorSlice = percentages.slice(Math.ceil(windowLen / 2));
    const mean = (a: number[]) =>
      a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
    const trendPercentage =
      priorSlice.length && recentSlice.length
        ? round2(mean(recentSlice) - mean(priorSlice))
        : 0;
    const trend: StudentStatsResult['trend'] =
      trendPercentage > 1
        ? 'improving'
        : trendPercentage < -1
          ? 'declining'
          : 'stable';

    const bySubject = new Map<
      string,
      { code: string; name: string; sum: number; n: number }
    >();
    for (const g of grades) {
      const e = bySubject.get(g.subject_id) ?? {
        code: g.subjects?.code ?? '',
        name: g.subjects?.name ?? 'Subject',
        sum: 0,
        n: 0,
      };
      e.sum += pct(g);
      e.n += 1;
      bySubject.set(g.subject_id, e);
    }
    const subjectStats = [...bySubject.values()].map((e) => {
      const average = round2(e.sum / e.n);
      return {
        code: e.code,
        name: e.name,
        average,
        grade: this.crud.calculateLetterGrade(average, ranges),
        count: e.n,
      };
    });

    const recentAssessments = grades.slice(0, 5).map((g) => {
      const score = Number(g.marks_obtained);
      return {
        id: g.assessments?.id ?? g.subject_id,
        name: g.assessments?.name ?? 'Assessment',
        courseName:
          g.assessments?.courses?.course_name ?? g.subjects?.name ?? '',
        date: (g.assessments?.due_date ?? g.entered_at).toISOString(),
        grade: g.letter_grade ?? this.crud.calculateLetterGrade(pct(g), ranges),
        score,
        totalMarks: g.max_marks,
      };
    });

    return {
      averagePercentage,
      passRate,
      totalAssessments,
      trend,
      trendPercentage,
      subjectStats,
      recentAssessments,
    };
  }
}
