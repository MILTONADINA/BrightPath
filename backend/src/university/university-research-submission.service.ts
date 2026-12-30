import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  loadProjectForCaller,
  type ResearchProjectInScope,
} from './university-research-project-scope.helper';
import { intentConflict } from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import {
  evaluateThesisSubmission,
  type SubmittedVersion,
} from './research-examination.helper';
import {
  callerIsProjectStudent,
  submissionDigest,
  submissionView,
  toSubmittedVersion,
  type ThesisSubmissionRow,
} from './university-research-submission.helper';
import type { SubmitThesisDto } from './dto/university-research-submission.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

type Decision =
  | { kind: 'written' | 'replayed'; row: ThesisSubmissionRow }
  | { kind: 'denied'; code: string };

/**
 * UniversityResearchSubmissionService - FR-011 / US-77.6. The enrolled student
 * submits one exact-bytes thesis version. Identical bytes replay the existing
 * version and receipt; a different digest is the next version; an intent reused
 * for different bytes is refused. The project row is locked FOR UPDATE inside the
 * transaction, so versions serialise. A refusal is audited and writes no row; a
 * success is audited in the same transaction.
 */
@Injectable()
export class UniversityResearchSubmissionService {
  constructor(private readonly prisma: PrismaService) {}

  async submit(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: SubmitThesisDto,
  ) {
    const { tenantId, userId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const isStudent = await callerIsProjectStudent(
      this.prisma,
      tenantId,
      userId,
      project.studentId,
    );
    if (!isStudent) {
      await this.auditDenied(project, userId, 'AUTHORITY_MISSING');
      throw new DomainException(
        ErrorCode.RESEARCH_AUTHORITY_MISSING,
        'Only the enrolled student may submit this thesis',
        { missingDecision: 'student relationship' },
      );
    }
    const digest = submissionDigest(project.id, dto);
    const committed = await this.prisma.research_thesis_submissions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return submissionView(committed);
    }
    try {
      const decision = await this.prisma.$transaction((tx: Db) =>
        this.decide(tx, context, project, dto, digest),
      );
      if (decision.kind === 'denied') throw intentConflict();
      return submissionView(decision.row);
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }

  private async decide(
    tx: Db,
    context: UniversityAuthorizationContext,
    project: ResearchProjectInScope,
    dto: SubmitThesisDto,
    digest: string,
  ): Promise<Decision> {
    const { tenantId, userId } = context;
    await tx.$queryRaw`SELECT id FROM research_projects WHERE id = ${project.id}::uuid AND tenant_id = ${tenantId}::uuid FOR UPDATE`;
    const sameBytes = await tx.research_thesis_submissions.findFirst({
      where: {
        tenant_id: tenantId,
        project_id: project.id,
        content_digest: dto.content_digest,
      },
    });
    const reusedIntent = await tx.research_thesis_submissions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    const latest = await tx.research_thesis_submissions.findFirst({
      where: { tenant_id: tenantId, project_id: project.id },
      orderBy: { version: 'desc' },
    });
    const known: SubmittedVersion[] = [];
    for (const row of [sameBytes, reusedIntent, latest]) {
      if (row) known.push(toSubmittedVersion(row));
    }
    const verdict = evaluateThesisSubmission(known, {
      contentDigest: dto.content_digest,
      intentId: dto.intent_id,
    });
    if (!verdict.ok) {
      await this.auditDenied(project, userId, verdict.code, tx);
      return { kind: 'denied', code: verdict.code };
    }
    if (verdict.status === 'replayed' && sameBytes) {
      return { kind: 'replayed', row: sameBytes };
    }
    const row = await tx.research_thesis_submissions.create({
      data: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        version: verdict.version,
        content_digest: dto.content_digest,
        receipt_id: verdict.receiptId,
        submitted_by: userId,
        intent_id: dto.intent_id,
        intent_digest: digest,
      },
    });
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'research.submission.created',
        resource_type: 'research_thesis_submission',
        resource_id: row.id,
        school_id: project.organizationId,
        changes: { version: row.version },
        status: 'success',
      },
    });
    return { kind: 'written', row };
  }

  private async auditDenied(
    project: ResearchProjectInScope,
    userId: string,
    code: string,
    client: Pick<PrismaService, 'audit_logs'> = this.prisma,
  ): Promise<void> {
    await client.audit_logs.create({
      data: {
        tenant_id: project.tenantId,
        user_id: userId,
        action: 'research.submission.denied',
        resource_type: 'research_project',
        resource_id: project.id,
        school_id: project.organizationId,
        changes: { code },
        status: 'denied',
      },
    });
  }
}
