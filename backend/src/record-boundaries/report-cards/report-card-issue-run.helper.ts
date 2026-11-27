import { Prisma } from '@prisma/client';
import {
  ActorOrganizationScope,
  scopeCoversOrganization,
} from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertSameRecordIntent,
  isUniqueViolation,
  recordNotFound,
  SERIALIZABLE,
} from '../record-boundary-common.helper';
import { ReportCardScope } from './report-card-issue-source.helper';
import {
  REPORT_CARD_ISSUE_SELECT,
  ReportCardIssueRow,
} from './report-card-issue-view.helper';
import {
  IssueWrite,
  writeReportCardIssue,
} from './report-card-issue-write.helper';

/**
 * The learner's school, when the caller's route-authorized scope names it.
 * Absent, other-school and other-tenant learners all answer the same 404.
 */
export async function resolveLearnerScope(
  prisma: PrismaService,
  tenantId: string,
  callerScope: ActorOrganizationScope,
  studentId: string,
): Promise<ReportCardScope> {
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  if (
    !student ||
    !scopeCoversOrganization(callerScope, student.organization_id)
  ) {
    throw recordNotFound();
  }
  return { tenantId, organizationId: student.organization_id };
}

/** A replayed intent returns its issue, or refuses a reused key with a new effect. */
export async function issueByIntent(
  prisma: PrismaService,
  scope: ReportCardScope,
  intentId: string,
  intentDigest: string,
): Promise<ReportCardIssueRow | null> {
  const row = await prisma.report_card_issues.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      intent_id: intentId,
    },
    select: REPORT_CARD_ISSUE_SELECT,
  });
  if (!row) return null;
  assertSameRecordIntent(row.intent_digest, intentDigest);
  return row;
}

/**
 * Run the issue transaction. A lost race on the same intent or the same content
 * address returns the one winning issue; any other unique violation (a second
 * root or a second successor) is re-evaluated so the caller gets the typed
 * refusal rather than a raw database error.
 */
export async function runIssueWrite(
  prisma: PrismaService,
  input: IssueWrite,
): Promise<ReportCardIssueRow> {
  try {
    return await prisma.$transaction(
      (tx) => writeReportCardIssue(tx, input),
      SERIALIZABLE,
    );
  } catch (error) {
    if (!isUniqueViolation(error) && !isSerializationAbort(error)) throw error;
    const replay = await issueByIntent(
      prisma,
      input.scope,
      input.intentId,
      input.intentDigest,
    );
    if (replay) return replay;
    const sameContent = await prisma.report_card_issues.findFirst({
      where: {
        tenant_id: input.scope.tenantId,
        organization_id: input.scope.organizationId,
        content_digest: input.rendered.contentDigest,
      },
      select: REPORT_CARD_ISSUE_SELECT,
    });
    if (sameContent) return sameContent;
    // Re-run once outside the race: it now raises the typed refusal
    // (already issued, not current, or source changed).
    return prisma.$transaction(
      (tx) => writeReportCardIssue(tx, input),
      SERIALIZABLE,
    );
  }
}

function isSerializationAbort(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2034'
  );
}
