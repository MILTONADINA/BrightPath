import { Injectable } from '@nestjs/common';
import {
  ActorOrganizationScope,
  scopeCoversOrganization,
} from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  RECORD_BOUNDARY_PAGE_MAX,
  recordNotFound,
  withRecordSchema,
} from '../record-boundary-common.helper';
import {
  RecordBoundariesReportCardIssueDto,
  RecordBoundariesReportCardIssuePageDto,
  RecordBoundariesReportCardIssuesQueryDto,
} from './dto/report-card-issue.dto';
import { REPORT_CARD_ISSUES_MIGRATION } from './report-card-issue-policy.helper';
import { resolveLearnerScope } from './report-card-issue-run.helper';
import { ReportCardScope } from './report-card-issue-source.helper';
import {
  REPORT_CARD_DELIVERY_MAX,
  REPORT_CARD_ISSUE_SELECT,
  ReportCardDeliveryRow,
  toReportCardIssueView,
} from './report-card-issue-view.helper';
import { successorOf } from './report-card-issue-write.helper';

const DELIVERY_SELECT = {
  issue_id: true,
  channel: true,
  state: true,
  failure_code: true,
  recorded_at: true,
} as const;

/**
 * Report-card retrieval (FR-031, FR-032). Every read re-checks the caller's
 * CURRENT route-authorized school scope; no stored grant, link or earlier
 * download is trusted. Guardian retrieval is not enabled in
 * FIRST_SCHOOL_PORTAL_V1 (staff-only cohort), so a revoked or any other guardian
 * is denied with the same non-disclosing 404 as an absent record.
 */
@Injectable()
export class RecordBoundariesReportCardIssueReadService {
  constructor(private readonly prisma: PrismaService) {}

  get(
    tenantId: string,
    callerScope: ActorOrganizationScope,
    issueId: string,
  ): Promise<RecordBoundariesReportCardIssueDto> {
    return withRecordSchema(REPORT_CARD_ISSUES_MIGRATION, async () => {
      const row = await this.prisma.report_card_issues.findFirst({
        where: { id: issueId, tenant_id: tenantId },
        select: REPORT_CARD_ISSUE_SELECT,
      });
      if (!row || !scopeCoversOrganization(callerScope, row.organization_id)) {
        throw recordNotFound();
      }
      const scope = { tenantId, organizationId: row.organization_id };
      const [next, deliveries] = await Promise.all([
        successorOf(this.prisma, scope, row.id),
        this.deliveries(scope, [row.id], REPORT_CARD_DELIVERY_MAX),
      ]);
      return toReportCardIssueView(row, next, deliveries.get(row.id) ?? []);
    });
  }

  list(
    tenantId: string,
    callerScope: ActorOrganizationScope,
    query: RecordBoundariesReportCardIssuesQueryDto,
  ): Promise<RecordBoundariesReportCardIssuePageDto> {
    return withRecordSchema(REPORT_CARD_ISSUES_MIGRATION, async () => {
      const scope = await resolveLearnerScope(
        this.prisma,
        tenantId,
        callerScope,
        query.student_id,
      );
      const limit = Math.min(query.limit ?? 20, RECORD_BOUNDARY_PAGE_MAX);
      const rows = await this.prisma.report_card_issues.findMany({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          student_id: query.student_id,
          ...(query.term_id ? { term_id: query.term_id } : {}),
          ...(query.cursor ? { id: { gt: query.cursor } } : {}),
        },
        select: REPORT_CARD_ISSUE_SELECT,
        orderBy: { id: 'asc' },
        take: limit + 1,
      });
      const page = rows.slice(0, limit);
      const ids = page.map((row) => row.id);
      const successors = await this.prisma.report_card_issues.findMany({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          supersedes_id: { in: ids },
        },
        select: { id: true, supersedes_id: true },
        take: ids.length,
      });
      const nextOf = new Map(successors.map((s) => [s.supersedes_id, s.id]));
      const deliveries = await this.deliveries(
        scope,
        ids,
        ids.length * REPORT_CARD_DELIVERY_MAX,
      );
      return {
        // A list presents metadata and lineage only; the document is read per issue.
        items: page.map((row) => ({
          ...toReportCardIssueView(
            row,
            nextOf.get(row.id) ?? null,
            deliveries.get(row.id) ?? [],
          ),
          document: null,
        })),
        pagination: 'LIVE_KEYSET' as const,
        next_cursor:
          rows.length > limit ? (page[page.length - 1]?.id ?? null) : null,
      };
    });
  }

  /** Per-channel delivery attempts, newest first, at most REPORT_CARD_DELIVERY_MAX per issue. */
  private async deliveries(
    scope: ReportCardScope,
    issueIds: string[],
    take: number,
  ): Promise<Map<string, ReportCardDeliveryRow[]>> {
    const out = new Map<string, ReportCardDeliveryRow[]>();
    if (issueIds.length === 0) return out;
    const rows = await this.prisma.report_card_issue_deliveries.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        issue_id: { in: issueIds },
      },
      select: DELIVERY_SELECT,
      orderBy: { recorded_at: 'desc' },
      take,
    });
    for (const row of rows) {
      const list = out.get(row.issue_id) ?? [];
      if (list.length < REPORT_CARD_DELIVERY_MAX) list.push(row);
      out.set(row.issue_id, list);
    }
    return out;
  }
}
