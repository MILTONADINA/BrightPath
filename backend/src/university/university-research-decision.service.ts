import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  loadProjectForCaller,
  type ResearchProjectInScope,
} from './university-research-project-scope.helper';
import { intentConflict } from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import { isLatestAppointedExaminer } from './university-research-examiner-authority.helper';
import { evaluateDefenceDecision } from './research-examination.helper';
import {
  decisionDenial,
  decisionDigest,
  decisionView,
  isAttended,
} from './university-research-defence.helper';
import { recordedPublication } from './examination-policies/published-policy.helper';
import type { IssueDecisionDto } from './dto/university-research-defence.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

type Decision =
  { kind: 'written'; row: DecisionRow } | { kind: 'denied'; code: string };

interface DecisionRow {
  id: string;
  project_id: string;
  defence_record_id: string;
  label: string;
  vocabulary_version: string;
  created_at: Date;
  intent_digest: string;
}

/**
 * UniversityResearchDecisionService - FR-014 / US-77.7. Only the currently
 * appointed examiner (the latest examiner_appointments row for the project, whose
 * examiner is the caller's staff row) issues a reasoned decision on an attended
 * defence record. The label must be in the vocabulary version the defence was
 * bound to; a missing vocabulary refuses; scheduling or non-attendance alone never
 * produces a decision. The appointed-examiner check runs before any replay is
 * answered. The project row is locked FOR UPDATE inside the transaction.
 */
@Injectable()
export class UniversityResearchDecisionService {
  constructor(private readonly prisma: PrismaService) {}

  async issue(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: IssueDecisionDto,
  ) {
    const { tenantId, userId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const isExaminer = await isLatestAppointedExaminer(
      this.prisma,
      context,
      project,
    );
    if (!isExaminer) {
      await this.auditDenied(this.prisma, project, userId, 'AUTHORITY_MISSING');
      throw decisionDenial('AUTHORITY_MISSING');
    }
    const digest = decisionDigest(project.id, dto);
    const committed =
      await this.prisma.research_examination_decisions.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return decisionView(committed);
    }
    try {
      const decision = await this.prisma.$transaction((tx: Db) =>
        this.decide(tx, context, project, dto, digest, isExaminer),
      );
      if (decision.kind === 'denied') throw decisionDenial(decision.code);
      return decisionView(decision.row);
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }

  private async decide(
    tx: Db,
    context: UniversityAuthorizationContext,
    project: ResearchProjectInScope,
    dto: IssueDecisionDto,
    digest: string,
    isExaminer: boolean,
  ): Promise<Decision> {
    const { tenantId, userId } = context;
    const now = new Date();
    await tx.$queryRaw`SELECT id FROM research_projects WHERE id = ${project.id}::uuid AND tenant_id = ${tenantId}::uuid FOR UPDATE`;
    const record = await tx.research_defence_records.findFirst({
      where: {
        tenant_id: tenantId,
        project_id: project.id,
        id: dto.defence_record_id,
      },
    });
    if (!record) {
      await this.auditDenied(tx, project, userId, 'OUTCOME_NOT_ISSUED');
      return { kind: 'denied', code: 'OUTCOME_NOT_ISSUED' };
    }
    // The decision stays on the vocabulary the defence was recorded under,
    // which must have been published.
    const recorded = await tx.decision_vocabularies.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        programme_id: project.programId,
        version: record.vocabulary_version,
        valid_from: { lte: now },
        OR: [{ valid_to: null }, { valid_to: { gt: now } }],
      },
      select: { id: true, version: true, labels: true },
    });
    const vocabulary =
      recorded &&
      (await recordedPublication(
        tx,
        project,
        'decision_vocabularies',
        recorded.id,
      ))
        ? recorded
        : null;
    const verdict = evaluateDefenceDecision({
      label: dto.label.trim(),
      vocabulary,
      issuerIsAppointedExaminer: isExaminer,
      issuerAuthorityActive: isExaminer,
      attendance: isAttended(record.attendance)
        ? record.attendance
        : 'not_recorded',
      reasons: dto.reasons.map((reason) => reason.trim()),
    });
    if (!verdict.ok) {
      await this.auditDenied(tx, project, userId, verdict.code);
      return { kind: 'denied', code: verdict.code };
    }
    const row = await tx.research_examination_decisions.create({
      data: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        defence_record_id: record.id,
        label: dto.label.trim(),
        vocabulary_version: verdict.vocabularyVersion,
        reasons: dto.reasons.map((reason) => reason.trim()),
        issued_by: userId,
        intent_id: dto.intent_id,
        intent_digest: digest,
      },
    });
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'research.decision.issued',
        resource_type: 'research_examination_decision',
        resource_id: row.id,
        school_id: project.organizationId,
        changes: {
          label: row.label,
          vocabulary_version: row.vocabulary_version,
        },
        status: 'success',
      },
    });
    return { kind: 'written', row };
  }

  private async auditDenied(
    client: Pick<PrismaService, 'audit_logs'>,
    project: ResearchProjectInScope,
    userId: string,
    code: string,
  ): Promise<void> {
    await client.audit_logs.create({
      data: {
        tenant_id: project.tenantId,
        user_id: userId,
        action: 'research.decision.denied',
        resource_type: 'research_project',
        resource_id: project.id,
        school_id: project.organizationId,
        changes: { code },
        status: 'denied',
      },
    });
  }
}
