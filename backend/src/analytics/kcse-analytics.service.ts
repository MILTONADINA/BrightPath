import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  KCSE_GRADES,
  formatDelta,
  gradeToPoints,
  isCollegeQualified,
  isUniversityQualified,
  pointsToGrade,
} from './kcse-analytics.helpers';

type KcseRow = {
  student_id: string | null;
  subject_id: string | null;
  mean_score: { toNumber(): number } | null;
  grade: string | null;
  points: number | null;
  stream: string | null;
};

/**
 * KcseAnalyticsService — aggregates kcse_results for a year into the shape
 * KCSEAnalytics.tsx consumes. Tenant is resolved from the caller JWT; the
 * portal falls back to a demo dataset when no rows exist (empty year).
 */
@Injectable()
export class KcseAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new BadRequestException('No tenant resolved for caller');
    }
    return profile.tenant_id;
  }

  private rows(tenantId: string, year: number) {
    return this.prisma.kcse_results.findMany({
      // prisma-scan-allow-unbounded: full-cohort KCSE aggregation — means, grade
      // distribution and stream stats are only correct over ALL candidates for
      // the tenant+year; a take cap would silently skew every analytic below.
      where: { tenant_id: tenantId, year },
      select: {
        student_id: true,
        subject_id: true,
        mean_score: true,
        grade: true,
        points: true,
        stream: true,
      },
    });
  }

  async getYear(userId: string, year: number) {
    const tenantId = await this.resolveTenant(userId);
    const rows = (await this.rows(tenantId, year)) as KcseRow[];
    if (rows.length === 0) return null; // portal renders empty/demo state

    const points = (r: KcseRow) => r.points ?? gradeToPoints(r.grade);
    const studentIds = new Set(rows.map((r) => r.student_id).filter(Boolean));
    const totalCandidates = studentIds.size || rows.length;
    const meanPoints =
      rows.reduce((s, r) => s + points(r), 0) / (rows.length || 1);
    const meanScore =
      rows.reduce((s, r) => s + (r.mean_score?.toNumber() ?? 0), 0) /
      (rows.length || 1);

    const uni = rows.filter((r) => isUniversityQualified(points(r))).length;
    const college = rows.filter((r) => isCollegeQualified(points(r))).length;
    const top = rows.reduce((m, r) => Math.max(m, points(r)), 0);

    const prior = (await this.rows(tenantId, year - 1)) as KcseRow[];
    const priorMean = prior.length
      ? prior.reduce((s, r) => s + (r.mean_score?.toNumber() ?? 0), 0) /
        prior.length
      : meanScore;

    return {
      totalCandidates,
      meanScore: Math.round(meanScore * 10) / 10,
      meanGrade: pointsToGrade(meanPoints),
      universityQualified: uni,
      collegeQualified: college,
      topScore: `${pointsToGrade(top)} (${top} points)`,
      improvement: formatDelta(meanScore - priorMean),
      subjectAnalysis: await this.subjectAnalysis(tenantId, rows),
      gradeDistribution: this.gradeDistribution(rows),
      streamPerformance: this.streamPerformance(rows),
      yearlyTrend: await this.yearlyTrend(tenantId, year),
    };
  }

  private static groupBy(
    rows: KcseRow[],
    key: (r: KcseRow) => string | null,
  ): Map<string, KcseRow[]> {
    const out = new Map<string, KcseRow[]>();
    for (const r of rows) {
      const k = key(r);
      if (k == null) continue;
      const bucket = out.get(k);
      if (bucket) bucket.push(r);
      else out.set(k, [r]);
    }
    return out;
  }

  private async subjectAnalysis(tenantId: string, rows: KcseRow[]) {
    const byId = KcseAnalyticsService.groupBy(rows, (r) => r.subject_id);
    const subjects = await this.prisma.subjects.findMany({
      // prisma-scan-allow-unbounded: bounded by the id IN (...) set derived from
      // the already-fetched result rows — at most the tenant's subject catalogue.
      where: { tenant_id: tenantId, id: { in: [...byId.keys()] } },
      select: { id: true, name: true },
    });
    const names = new Map(subjects.map((s) => [s.id, s.name]));
    return [...byId.entries()].map(([id, list]) => {
      const mean =
        list.reduce((s, r) => s + (r.mean_score?.toNumber() ?? 0), 0) /
        list.length;
      const pts =
        list.reduce((s, r) => s + (r.points ?? gradeToPoints(r.grade)), 0) /
        list.length;
      return {
        subject: names.get(id) ?? 'Unknown',
        mean: Math.round(mean * 10) / 10,
        grade: pointsToGrade(pts),
        improvement: formatDelta(0),
      };
    });
  }

  private gradeDistribution(rows: KcseRow[]) {
    return KCSE_GRADES.map((grade, idx) => ({
      grade,
      plain: 5 - idx,
      count: rows.filter((r) => r.grade === grade).length,
    }));
  }

  private streamPerformance(rows: KcseRow[]) {
    const byStream = KcseAnalyticsService.groupBy(
      rows,
      (r) => r.stream ?? 'Unassigned',
    );
    return [...byStream.entries()].map(([stream, list]) => {
      const mean =
        list.reduce((s, r) => s + (r.mean_score?.toNumber() ?? 0), 0) /
        list.length;
      const topGrade = pointsToGrade(
        list.reduce(
          (m, r) => Math.max(m, r.points ?? gradeToPoints(r.grade)),
          0,
        ),
      );
      return {
        stream,
        mean: Math.round(mean * 10) / 10,
        candidates:
          new Set(list.map((r) => r.student_id).filter(Boolean)).size ||
          list.length,
        topGrade,
      };
    });
  }

  private async yearlyTrend(tenantId: string, year: number) {
    const out: { year: string; mean: number }[] = [];
    for (let y = year - 4; y <= year; y++) {
      const list = (await this.rows(tenantId, y)) as KcseRow[];
      if (list.length === 0) continue;
      const mean =
        list.reduce((s, r) => s + (r.mean_score?.toNumber() ?? 0), 0) /
        list.length;
      out.push({ year: String(y), mean: Math.round(mean * 10) / 10 });
    }
    return out;
  }
}
