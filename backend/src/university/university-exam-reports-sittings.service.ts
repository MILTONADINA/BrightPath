import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import {
  REPORT_SNAPSHOT_OPTIONS,
  requireLatestReportPolicy,
} from './university-exam-report-policy.service';
import { reportEnvelope, suppressCell } from './university-exam-report.helper';

/**
 * FR-020 reports backed by this feature's own records: sitting attendance
 * (university_exam_sitting_attendance) and grading versions (mark entries and
 * published result versions). No other source is read. Each report reads in one
 * REPEATABLE READ snapshot and suppresses cells below the versioned cohort.
 */
@Injectable()
export class UniversityExamReportsSittingsService {
  constructor(private readonly prisma: PrismaService) {}

  async sittingAttendanceReport(context: UniversityAuthorizationContext) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    return this.prisma.$transaction(async (tx) => {
      const policy = await requireLatestReportPolicy(tx, tenantId);
      const where = { tenant_id: tenantId };
      const groups = await tx.university_exam_sitting_attendance.groupBy({
        by: ['attendance_status'],
        where,
        _count: { _all: true },
        orderBy: { attendance_status: 'asc' },
        take: 100,
      });
      const denominator = await tx.university_exam_sitting_attendance.count({
        where,
      });
      const watermark = await tx.university_exam_sitting_attendance.aggregate({
        where,
        _max: { created_at: true },
      });
      const covered = groups.reduce((sum, g) => sum + g._count._all, 0);
      return reportEnvelope({
        reportKind: 'sitting-attendance',
        tenantId,
        policyVersion: policy.policy_version,
        minCohortSize: policy.min_cohort_size,
        sourceWatermark: watermark._max.created_at,
        denominator,
        complete: covered === denominator,
        rows: groups.map((g) => ({
          attendance_status: g.attendance_status,
          count: suppressCell(g._count._all, policy.min_cohort_size),
        })),
      });
    }, REPORT_SNAPSHOT_OPTIONS);
  }

  async gradingVersionReport(context: UniversityAuthorizationContext) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    return this.prisma.$transaction(async (tx) => {
      const policy = await requireLatestReportPolicy(tx, tenantId);
      const where = { tenant_id: tenantId };
      const marks = await tx.university_exam_mark_entries.groupBy({
        by: ['mark_version'],
        where,
        _count: { _all: true },
        orderBy: { mark_version: 'asc' },
        take: 100,
      });
      const results = await tx.university_exam_result_versions.groupBy({
        by: ['result_version'],
        where,
        _count: { _all: true },
        orderBy: { result_version: 'asc' },
        take: 100,
      });
      const markTotal = await tx.university_exam_mark_entries.count({ where });
      const resultTotal = await tx.university_exam_result_versions.count({
        where,
      });
      const markWatermark = await tx.university_exam_mark_entries.aggregate({
        where,
        _max: { created_at: true },
      });
      const resultWatermark =
        await tx.university_exam_result_versions.aggregate({
          where,
          _max: { created_at: true },
        });
      const covered =
        marks.reduce((sum, g) => sum + g._count._all, 0) +
        results.reduce((sum, g) => sum + g._count._all, 0);
      const stamps = [
        markWatermark._max.created_at,
        resultWatermark._max.created_at,
      ].filter((d): d is Date => d !== null);
      const newest = stamps.length
        ? new Date(Math.max(...stamps.map((d) => d.getTime())))
        : null;
      return reportEnvelope({
        reportKind: 'grading-version',
        tenantId,
        policyVersion: policy.policy_version,
        minCohortSize: policy.min_cohort_size,
        sourceWatermark: newest,
        denominator: markTotal + resultTotal,
        complete: covered === markTotal + resultTotal,
        rows: [
          ...marks.map((g) => ({
            source: 'mark_entry',
            version: g.mark_version,
            count: suppressCell(g._count._all, policy.min_cohort_size),
          })),
          ...results.map((g) => ({
            source: 'result_version',
            version: g.result_version,
            count: suppressCell(g._count._all, policy.min_cohort_size),
          })),
        ],
      });
    }, REPORT_SNAPSHOT_OPTIONS);
  }
}
