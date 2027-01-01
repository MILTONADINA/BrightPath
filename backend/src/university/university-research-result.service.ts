import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ResearchActorContext } from './research-actor-context.helper';
import {
  isLearner,
  lower,
  ownProjectRefusal,
  projectParties,
} from './research-own-project.helper';
import {
  loadProjectForCaller,
  type ResearchProjectInScope,
} from './university-research-project-scope.helper';
import { intentConflict } from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { capstoneAwardFor } from './university-research-capstone.helper';
import {
  evaluateResearchResult,
  projectAwardFromResearch,
  type GraduationRule,
} from './research-result-publication.helper';
import {
  resultDenial,
  resultDigest,
  resultView,
  type ResearchResultRow,
} from './university-research-result.helper';
import type { IssueResearchResultDto } from './dto/university-research-result.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchResultService - FR-016 / US-77.9. The graduate board issues
 * an immutable, source-bound research result. Authority is the RESULT_ISSUE
 * capability in the project's school; role labels grant nothing. A result is a
 * new version, never an edit; the version is numbered under a row lock on the
 * project so concurrent issues serialise. Board approval records the result
 * only: the award projection reads the programme's graduation rule, and no such
 * rule is stored yet, so the award stays pending. A refusal is audited and
 * writes no row; a success is audited in the same transaction.
 */
@Injectable()
export class UniversityResearchResultService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: UniversityResearchCapabilityService,
  ) {}

  async issue(
    context: ResearchActorContext,
    projectId: string,
    dto: IssueResearchResultDto,
  ) {
    const { tenantId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const digest = resultDigest(project.id, dto);
    const holds = await this.capability.holdsCapability(
      context,
      RESEARCH_CAPABILITY.RESULT_ISSUE,
      project.organizationId,
    );
    try {
      const decision = await this.prisma.$transaction((tx: Db) =>
        this.decide(tx, context, project, dto, digest, holds),
      );
      if (decision.kind === 'denied') throw resultDenial(decision.code);
      return {
        ...resultView(decision.row),
        organization_id: project.organizationId,
        acted_by: context.userId,
      };
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }

  private async decide(
    tx: Db,
    context: ResearchActorContext,
    project: ResearchProjectInScope,
    dto: IssueResearchResultDto,
    digest: string,
    holds: boolean,
  ): Promise<
    | { kind: 'written'; row: ResearchResultRow }
    | { kind: 'denied'; code: string }
  > {
    const { tenantId, userId } = context;
    // Without the capability no stored row is read and the refusal is audited.
    if (holds) {
      const prior = await this.admitted(tx, context, project, dto, digest);
      if (prior) return { kind: 'written', row: prior };
    }
    await tx.$queryRaw`SELECT id FROM research_projects WHERE id = ${project.id}::uuid AND tenant_id = ${tenantId}::uuid FOR UPDATE`;
    const latest = await tx.research_results.findFirst({
      where: { tenant_id: tenantId, project_id: project.id },
      orderBy: { version: 'desc' },
      select: {
        version: true,
        outcome_label: true,
        reasons: true,
        issued_by: true,
      },
    });
    const decided = await tx.research_proposal_versions.findFirst({
      where: {
        tenant_id: tenantId,
        project_id: project.id,
        transition: 'approved',
      },
      select: { id: true },
    });
    const verdict = evaluateResearchResult(
      latest
        ? [
            {
              version: latest.version,
              outcomeLabel: latest.outcome_label,
              reasons: [],
              issuedBy: latest.issued_by,
            },
          ]
        : [],
      {
        issuerIsCurrentBoard: holds,
        boardAuthorityActive: holds,
        decisionRecorded: decided !== null,
        outcomeLabel: dto.outcome_label.trim(),
        reasons: dto.reasons.map((reason) => ({
          text: reason.text,
          sourceRef: reason.source_ref,
        })),
      },
    );
    if (!verdict.ok) {
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: userId,
          action: 'research.result.denied',
          resource_type: 'research_project',
          resource_id: project.id,
          school_id: project.organizationId,
          changes: { code: verdict.code },
          status: 'denied',
        },
      });
      return { kind: 'denied', code: verdict.code };
    }
    // No graduation rule is stored: the spec's data model names none. Until one
    // is configured the projection reads it as null and the award stays pending.
    const graduationRule: GraduationRule | null = null;
    const award = projectAwardFromResearch(graduationRule, false);
    // FR-021 / US-77.12: a capstone presentation contributes to an award only through
    // the exact published capstone rule; recorded with the rule version it used.
    const capstone = await capstoneAwardFor(tx, project, new Date(), true);
    const row = await tx.research_results.create({
      data: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        version: verdict.version,
        outcome_label: dto.outcome_label.trim(),
        reasons: dto.reasons.map((reason) => ({
          text: reason.text.trim(),
          sourceRef: reason.source_ref.trim(),
        })),
        award_projection: award.reason,
        issued_by: userId,
        intent_id: dto.intent_id,
        intent_digest: digest,
      },
    });
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'research.result.issued',
        resource_type: 'research_result',
        resource_id: row.id,
        school_id: project.organizationId,
        changes: {
          version: row.version,
          award_projection: award.reason,
          capstone_rule_version: capstone.ruleVersion,
          capstone_contributes: capstone.contributes,
        },
        status: 'success',
      },
    });
    return { kind: 'written', row };
  }

  /**
   * FR-038 / FR-039, after the lock: the live grant and factor, this person's
   * stored intent, then never the learner, a supervisor or an examiner.
   */
  private async admitted(
    tx: Db,
    context: ResearchActorContext,
    project: ResearchProjectInScope,
    dto: IssueResearchResultDto,
    digest: string,
  ): Promise<ResearchResultRow | null> {
    const { tenantId, userId } = context;
    await this.capability.fence(
      tx,
      context,
      RESEARCH_CAPABILITY.RESULT_ISSUE,
      project.organizationId,
    );
    await tx.$queryRaw`SELECT id FROM research_projects WHERE id = ${project.id}::uuid AND tenant_id = ${tenantId}::uuid FOR UPDATE`;
    const prior = await tx.research_results.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        issued_by: userId,
        intent_id: dto.intent_id,
      },
    });
    if (prior) {
      if (prior.intent_digest !== digest) throw intentConflict();
      return prior;
    }
    // FR-039: the learner, a supervisor or an examiner never issues it.
    const parties = await projectParties(tx, project);
    const account = lower(userId);
    if (
      isLearner(parties, account) ||
      parties.supervisorAccounts.has(account) ||
      parties.examinerAccounts.has(account)
    )
      throw ownProjectRefusal();
    return null;
  }
}
