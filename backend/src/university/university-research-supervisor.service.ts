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
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import {
  bindSupervisionApproval,
  type SupervisionVerdict,
} from './research-supervision-eligibility.helper';
import {
  supervisionDenial,
  supervisorAssignmentView,
  supervisorDigest,
  type SupervisorAssignmentRow,
} from './research-supervisor.helper';
import { supervisionVerdict } from './research-supervisor-facts.helper';
import { lockGrantedStaff } from './research-staff-records-scope.helper';
import type { AssignSupervisorDto } from './dto/university-research-supervisor.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

type Decision =
  | { kind: 'written'; row: SupervisorAssignmentRow }
  | { kind: 'denied'; verdict: Extract<SupervisionVerdict, { ok: false }> };

/**
 * UniversityResearchSupervisorService - FR-004 / FR-018 / US-77.2. Assigns a
 * supervisor to a research project under the programme's versioned supervision
 * rule. Authority is the SUPERVISOR_ASSIGN capability in the project's school
 * (role labels grant nothing). The approval must bind the current proposal
 * version and carry a reason. Inside one transaction the supervisor's staff row
 * is locked FOR UPDATE, so concurrent assignments to the same supervisor are
 * serialised and the capacity count is read after the earlier commit. A refusal
 * is audited and changes no assignment; a success is audited in the same
 * transaction. Replays by intent_id return the committed assignment.
 */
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
    const committed = await this.prisma.supervisor_assignments.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        recorded_by: context.userId,
        intent_id: dto.intent_id,
      },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return supervisorAssignmentView(committed);
    }
    const binding = bindSupervisionApproval(
      { approvedVersion: dto.proposal_version, reason: dto.reason },
      project.proposalVersion,
    );
    if (!binding.ok) {
      throw new DomainException(
        binding.code === 'VERSION_CONFLICT'
          ? ErrorCode.RESEARCH_VERSION_CONFLICT
          : ErrorCode.RESEARCH_REASON_REQUIRED,
        'The approval does not bind the current proposal version and a reason',
        { currentVersion: project.proposalVersion },
      );
    }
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
      await this.capability.requireCapability(
        context,
        RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN,
        project.organizationId,
        undefined,
        tx,
      );
    } else {
      await tx.$queryRaw`SELECT id FROM staff WHERE id = ${dto.supervisor_id}::uuid AND tenant_id = ${tenantId}::uuid AND organization_id = ${project.organizationId}::uuid FOR UPDATE`;
    }
    const now = Date.now();
    const supervisor = await tx.staff.findFirst({
      where: {
        id: dto.supervisor_id,
        tenant_id: tenantId,
        organization_id: project.organizationId,
        deleted_at: null,
      },
      select: { id: true, user_id: true },
    });
    // Nobody appoints themselves (FR-069). The appointee's account is read from
    // the store, so the letter case of the sent id cannot matter.
    const verdict =
      supervisor && supervisor.user_id.toLowerCase() !== userId.toLowerCase()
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
