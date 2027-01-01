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
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { type SupervisionVerdict } from './research-supervision-eligibility.helper';
import {
  supervisionDenial,
  supervisorAssignmentView,
  supervisorDigest,
  type SupervisorAssignmentRow,
} from './research-supervisor.helper';
import { supervisionVerdict } from './research-supervisor-facts.helper';
import {
  assignmentIntent,
  lockReviewedProposal,
  requireProposal,
} from './research-supervision-lock.helper';
import {
  linkedStaff,
  lockGrantedStaff,
} from './research-staff-records-scope.helper';
import type { AssignSupervisorDto } from './dto/university-research-supervisor.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

type Decision =
  | { kind: 'written'; row: SupervisorAssignmentRow }
  | { kind: 'denied'; verdict: Extract<SupervisionVerdict, { ok: false }> };

/** FR-018. Serialize capacity and proposal checks with assignment and audit. */
@Injectable()
export class UniversityResearchSupervisorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: UniversityResearchCapabilityService,
  ) {}

  async assign(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: AssignSupervisorDto,
    door: 'school' | 'research' = 'research',
  ) {
    const { tenantId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    await this.capability.requireCapability(
      context,
      RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN,
      project.organizationId,
    );
    const digest = supervisorDigest(project.id, dto);
    const committed =
      door === 'research'
        ? await assignmentIntent(
            this.prisma,
            tenantId,
            project.organizationId,
            project.id,
            context.userId,
            dto.intent_id,
          )
        : null;
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return supervisorAssignmentView(committed);
    }
    requireProposal(project, dto);
    try {
      const decision = await this.prisma.$transaction((tx: Db) =>
        this.decide(tx, context, project, dto, digest, door),
      );
      if (decision.kind === 'denied') throw supervisionDenial(decision.verdict);
      return supervisorAssignmentView(decision.row);
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }

  private async decide(
    tx: Db,
    context: UniversityAuthorizationContext,
    project: ResearchProjectInScope,
    dto: AssignSupervisorDto,
    digest: string,
    door: 'school' | 'research',
  ): Promise<Decision> {
    const { tenantId, userId } = context;
    if (door === 'school') {
      await lockGrantedStaff(tx, context, dto.supervisor_id);
    }
    await lockReviewedProposal(tx, project, dto);
    await this.capability.requireCapability(
      context,
      RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN,
      project.organizationId,
      undefined,
      tx,
    );
    if (door === 'school') {
      const prior = await assignmentIntent(
        tx,
        tenantId,
        project.organizationId,
        project.id,
        userId,
        dto.intent_id,
      );
      if (prior) {
        if (prior.intent_digest !== digest) throw intentConflict();
        return { kind: 'written', row: prior };
      }
    }
    const now = Date.now();
    const supervisor = await tx.staff.findFirst({
      where: {
        id: dto.supervisor_id,
        tenant_id: tenantId,
        organization_id: project.organizationId,
        deleted_at: null,
      },
      select: { id: true, user_id: true, profile_id: true },
    });
    // Nobody appoints themselves (FR-069). The appointee's account is read from
    // the store, so the letter case of the sent id cannot matter.
    const verdict =
      supervisor && !linkedStaff(supervisor, userId)
        ? await supervisionVerdict(tx, tenantId, project, dto, now)
        : {
            ok: false as const,
            code: 'SUPERVISOR_NOT_ELIGIBLE' as const,
            pendingDecision: null,
            continuityRequired: false,
          };
    if (!verdict.ok) {
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: userId,
          action: 'research.supervisor.denied',
          resource_type: 'research_project',
          resource_id: project.id,
          school_id: project.organizationId,
          changes: { code: verdict.code },
          status: 'denied',
        },
      });
      return { kind: 'denied', verdict };
    }
    const row = await tx.supervisor_assignments.create({
      data: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        supervisor_id: dto.supervisor_id,
        role: dto.role,
        valid_from: new Date(now),
        valid_to: null,
        rule_version: Number(verdict.ruleVersion),
        proposal_version: dto.proposal_version,
        recorded_by: userId,
        intent_id: dto.intent_id,
        intent_digest: digest,
      },
    });
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'research.supervisor.assigned',
        resource_type: 'research_supervisor_assignment',
        resource_id: row.id,
        school_id: project.organizationId,
        changes: {
          role: dto.role,
          rule_version: row.rule_version,
          proposal_version: row.proposal_version,
        },
        status: 'success',
      },
    });
    return { kind: 'written', row };
  }
}
