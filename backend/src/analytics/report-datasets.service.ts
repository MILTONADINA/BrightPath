import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';
import { buildAttendanceReportDataset } from './attendance-report-dataset.helper';
import { buildClassPerformanceReportDataset } from './class-performance-report-dataset.helper';
import {
  AttendanceReportQueryDto,
  ClassPerformanceReportQueryDto,
} from './dto/report-dataset-query.dto';
import { resolveAuthorizedReportSection } from './report-dataset-access.helper';
import {
  assertAnonymizationAnalysed,
  attendanceProjectionRequest,
  NO_REVIEWED_DISCLOSURE_ANALYSES,
  PrivacyAnonymizedReportDto,
  projectAnonymizedAttendance,
  REPORT_DISCLOSURE_ANALYSIS_SOURCE,
  REPORT_DISCLOSURE_QUERY_LEDGER,
  ReportDisclosureAnalysisSource,
  ReportDisclosureQueryLedger,
} from './report-dataset-disclosure.helper';

@Injectable()
export class ReportDatasetsService {
  private readonly analyses: ReportDisclosureAnalysisSource;
  private readonly ledger: ReportDisclosureQueryLedger | null;

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(REPORT_DISCLOSURE_ANALYSIS_SOURCE)
    analyses?: ReportDisclosureAnalysisSource,
    @Optional()
    @Inject(REPORT_DISCLOSURE_QUERY_LEDGER)
    ledger?: ReportDisclosureQueryLedger,
  ) {
    // FR-009: absent a registered reviewed-analysis store and recipient
    // ledger, the anonymized path is denied by default.
    this.analyses = analyses ?? NO_REVIEWED_DISCLOSURE_ANALYSES;
    this.ledger = ledger ?? null;
  }

  /** Identified, role-restricted staff dataset; never labelled anonymized. */
  attendance(context: AnalyticsAccessContext, query: AttendanceReportQueryDto) {
    return buildAttendanceReportDataset(this.prisma, context, query);
  }

  /** Identified, role-restricted staff dataset; never labelled anonymized. */
  classPerformance(
    context: AnalyticsAccessContext,
    query: ClassPerformanceReportQueryDto,
  ) {
    return buildClassPerformanceReportDataset(this.prisma, context, query);
  }

  /**
   * FR-009 / US-83.6: anonymized class attendance distribution. Section
   * ownership is resolved under the JWT tenant and the caller's school scope
   * first; the reviewed analysis is then required before any learner read.
   */
  async anonymizedAttendance(
    context: AnalyticsAccessContext,
    query: AttendanceReportQueryDto,
  ): Promise<PrivacyAnonymizedReportDto> {
    const section = await resolveAuthorizedReportSection(
      this.prisma,
      context,
      query.classSectionId,
    );
    const scope = {
      tenantId: context.tenantId,
      organizationId: section.organizationId,
      recipientUserId: context.userId,
    };
    const analysis = await assertAnonymizationAnalysed(
      this.analyses,
      scope,
      attendanceProjectionRequest(query.classSectionId, 0),
    );
    const dataset = await buildAttendanceReportDataset(
      this.prisma,
      context,
      query,
    );
    return projectAnonymizedAttendance(
      this.ledger,
      analysis,
      scope,
      query.classSectionId,
      dataset,
    );
  }
}
