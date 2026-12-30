import { Injectable } from '@nestjs/common';
import {
  ActorOrganizationScope,
  scopeCoversOrganization,
} from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { RECORD_BOUNDARY_OPERATIONS } from '../../common/capabilities/record-boundaries.capabilities';
import {
  recordIntentDigest,
  recordNotFound,
  withRecordSchema,
} from '../record-boundary-common.helper';
import {
  RecordBoundariesIssueReportCardDto,
  RecordBoundariesReissueReportCardDto,
  RecordBoundariesReportCardIssueDto,
} from './dto/report-card-issue.dto';
import {
  assertReportCardIssueApproved,
  assertReportCardReissueApproved,
  isReportCardIssueApproved,
  isReportCardReissueApproved,
  REPORT_CARD_ISSUES_MIGRATION,
  resolveReportCardFields,
} from './report-card-issue-policy.helper';
import { renderReportCard } from './report-card-issue-render.helper';
import {
  issueByIntent,
  resolveLearnerScope,
  runIssueWrite,
} from './report-card-issue-run.helper';
import {
  loadReportCardSources,
  ReportCardTarget,
} from './report-card-issue-source.helper';
import {
  REPORT_CARD_ISSUE_SELECT,
  toReportCardIssueView,
} from './report-card-issue-view.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { successorOf } from './report-card-issue-write.helper';

const OPS = RECORD_BOUNDARY_OPERATIONS;

/**
 * Report-card issue and reissue (BP-REPORT-CARD-ISSUE-001,
 * BP-REPORT-CARD-REISSUE-001; FR-030..FR-032, US-31.7). Both operations are
 * default-off (O-31-3) and refuse before any domain read. When enabled, an
 * issue is one content-addressed, append-only projection of exact published
 * sources; a reissue appends a linked version and both are retained.
 */
@Injectable()
export class RecordBoundariesReportCardIssuesService {
  constructor(private readonly prisma: PrismaService) {}

  issue(
    actorId: string,
    tenantId: string,
    callerScope: ActorOrganizationScope,
    dto: RecordBoundariesIssueReportCardDto,
  ): Promise<RecordBoundariesReportCardIssueDto> {
    assertReportCardIssueApproved(isReportCardIssueApproved());
    return withRecordSchema(REPORT_CARD_ISSUES_MIGRATION, async () => {
      const scope = await resolveLearnerScope(
        this.prisma,
        tenantId,
        callerScope,
        dto.student_id,
      );
      const intentDigest = recordIntentDigest(OPS.REPORT_CARD_ISSUE, dto);
      const replay = await issueByIntent(
        this.prisma,
        scope,
        dto.intent_id,
        intentDigest,
      );
      if (replay) return toReportCardIssueView(replay, null, []);

      const target: ReportCardTarget = {
        studentId: dto.student_id,
        termId: dto.term_id,
        classSectionId: dto.class_section_id,
      };
      const fields = resolveReportCardFields(dto.fields);
      const sources = await loadReportCardSources(this.prisma, scope, target);
      const rendered = renderReportCard({
        target,
        sources,
        fields,
        locale: dto.locale,
        supersedesId: null,
      });
      const row = await runIssueWrite(this.prisma, {
        actorId,
        scope,
        target,
        intentId: dto.intent_id,
        intentDigest,
        locale: dto.locale,
        rendered,
        supersedesId: null,
        reason: null,
      });
      return toReportCardIssueView(
        row,
        await successorOf(this.prisma, scope, row.id),
        [],
      );
    });
  }

  reissue(
    actorId: string,
    tenantId: string,
    callerScope: ActorOrganizationScope,
    issueId: string,
    dto: RecordBoundariesReissueReportCardDto,
  ): Promise<RecordBoundariesReportCardIssueDto> {
    assertReportCardReissueApproved(isReportCardReissueApproved());
    return withRecordSchema(REPORT_CARD_ISSUES_MIGRATION, async () => {
      const prior = await this.prisma.report_card_issues.findFirst({
        where: { id: issueId, tenant_id: tenantId },
        select: REPORT_CARD_ISSUE_SELECT,
      });
      if (
        !prior ||
        !scopeCoversOrganization(callerScope, prior.organization_id)
      ) {
        throw recordNotFound();
      }
      const scope = { tenantId, organizationId: prior.organization_id };
      const intentDigest = recordIntentDigest(OPS.REPORT_CARD_REISSUE, dto, {
        issue_id: issueId,
      });
      const replay = await issueByIntent(
        this.prisma,
        scope,
        dto.intent_id,
        intentDigest,
      );
      if (replay) {
        const next = await successorOf(this.prisma, scope, replay.id);
        return toReportCardIssueView(replay, next, []);
      }
      if (await successorOf(this.prisma, scope, prior.id)) {
        throw new DomainException(
          ErrorCode.REPORT_CARD_REISSUE_NOT_CURRENT,
          'This report card was already superseded; reissue the current one',
        );
      }
      const target: ReportCardTarget = {
        studentId: prior.student_id,
        termId: prior.term_id,
        classSectionId: prior.class_section_id,
      };
      const fields = resolveReportCardFields(dto.fields);
      const sources = await loadReportCardSources(this.prisma, scope, target);
      const rendered = renderReportCard({
        target,
        sources,
        fields,
        locale: dto.locale,
        supersedesId: prior.id,
      });
      const row = await runIssueWrite(this.prisma, {
        actorId,
        scope,
        target,
        intentId: dto.intent_id,
        intentDigest,
        locale: dto.locale,
        rendered,
        supersedesId: prior.id,
        reason: dto.reason.trim(),
      });
      return toReportCardIssueView(
        row,
        await successorOf(this.prisma, scope, row.id),
        [],
      );
    });
  }
}
