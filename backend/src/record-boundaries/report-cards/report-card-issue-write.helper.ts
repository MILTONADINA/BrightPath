import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  RecordBoundaryDb,
  writeRecordAudit,
} from '../record-boundary-common.helper';
import { RenderedReportCard } from './report-card-issue-render.helper';
import {
  assertSourcesUnchanged,
  ReportCardScope,
  ReportCardTarget,
} from './report-card-issue-source.helper';
import {
  issueBodyDigest,
  REPORT_CARD_ISSUE_SELECT,
  ReportCardIssueRow,
} from './report-card-issue-view.helper';

export interface IssueWrite {
  actorId: string;
  scope: ReportCardScope;
  target: ReportCardTarget;
  intentId: string;
  intentDigest: string;
  locale: string;
  rendered: RenderedReportCard;
  supersedesId: string | null;
  reason: string | null;
}

/** The issue that supersedes `issueId`, if any (one successor per issue). */
export async function successorOf(
  db: Pick<RecordBoundaryDb, 'report_card_issues'>,
  scope: ReportCardScope,
  issueId: string,
): Promise<string | null> {
  const next = await db.report_card_issues.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      supersedes_id: issueId,
    },
    select: { id: true },
  });
  return next?.id ?? null;
}

/**
 * One Serializable transaction: re-check the sources against what was rendered,
 * return the existing document when the content address already exists, refuse
 * a stale or no-change reissue, then append the issue and its audit row. A
 * failure anywhere leaves no issued artifact (FR-031, Failure Modes).
 */
export async function writeReportCardIssue(
  tx: RecordBoundaryDb,
  input: IssueWrite,
): Promise<ReportCardIssueRow> {
  const { scope, target, rendered } = input;
  await assertSourcesUnchanged(tx, scope, target, rendered);

  const existing = await tx.report_card_issues.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      content_digest: rendered.contentDigest,
    },
    select: REPORT_CARD_ISSUE_SELECT,
  });
  if (existing) return existing;

  if (input.supersedesId) {
    await assertReissueTarget(tx, scope, input.supersedesId, rendered);
  } else {
    await assertNoRootIssue(tx, scope, target);
  }

  const row = await tx.report_card_issues.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      student_id: target.studentId,
      term_id: target.termId,
      class_section_id: target.classSectionId,
      intent_id: input.intentId,
      intent_digest: input.intentDigest,
      content_digest: rendered.contentDigest,
      source_digests: rendered.sourceDigests,
      policy_digest: rendered.policyDigest,
      template_id: rendered.document.template_id as string,
      template_hash: rendered.templateHash,
      locale: input.locale,
      fields: rendered.fields,
      document: rendered.document as Prisma.InputJsonObject,
      publication_state: 'PUBLISHED',
      supersedes_id: input.supersedesId,
      reason: input.reason,
      issued_by: input.actorId,
    },
    select: REPORT_CARD_ISSUE_SELECT,
  });
  await writeRecordAudit(tx, {
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    actorId: input.actorId,
    action: input.supersedesId ? 'report_card.reissue' : 'report_card.issue',
    resourceType: 'report_card_issue',
    resourceId: row.id,
    changes: {
      content_digest: row.content_digest,
      supersedes_id: row.supersedes_id,
      source_count: rendered.sourceDigests.length,
      template_hash: row.template_hash,
      locale: row.locale,
    },
  });
  return row;
}

/** A first issue may not exist twice for the same learner and term. */
async function assertNoRootIssue(
  tx: RecordBoundaryDb,
  scope: ReportCardScope,
  target: ReportCardTarget,
): Promise<void> {
  const root = await tx.report_card_issues.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      student_id: target.studentId,
      term_id: target.termId,
      supersedes_id: null,
    },
    select: { id: true },
  });
  if (root) {
    throw new DomainException(
      ErrorCode.REPORT_CARD_ISSUE_SOURCE_CHANGED,
      'A report card is already issued for this learner and term from other sources; reissue it',
    );
  }
}

/** A reissue targets the current issue and must change what the card says. */
async function assertReissueTarget(
  tx: RecordBoundaryDb,
  scope: ReportCardScope,
  supersedesId: string,
  rendered: RenderedReportCard,
): Promise<void> {
  if (await successorOf(tx, scope, supersedesId)) {
    throw new DomainException(
      ErrorCode.REPORT_CARD_REISSUE_NOT_CURRENT,
      'This report card was already superseded; reissue the current one',
    );
  }
  const prior = await tx.report_card_issues.findFirst({
    where: {
      id: supersedesId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: REPORT_CARD_ISSUE_SELECT,
  });
  if (!prior) {
    throw new DomainException(
      ErrorCode.REPORT_CARD_REISSUE_NOT_CURRENT,
      'This report card is not the current issue',
    );
  }
  const unchanged =
    issueBodyDigest(prior) ===
    issueBodyDigest({
      document: rendered.document as Prisma.JsonValue,
      source_digests: rendered.sourceDigests,
      policy_digest: rendered.policyDigest,
      template_hash: rendered.templateHash,
    });
  if (unchanged) {
    throw new DomainException(
      ErrorCode.REPORT_CARD_REISSUE_NO_CHANGE,
      'Nothing changed since the current issue; no reissue was created',
    );
  }
}
