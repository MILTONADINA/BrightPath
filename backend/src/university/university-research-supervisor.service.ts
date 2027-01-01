import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ResearchActorContext } from './research-actor-context.helper';
import { decideSupervisorAssignment } from './research-supervisor-decide.helper';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import { intentConflict } from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import {
  supervisionDenial,
  supervisorAssignmentView,
  supervisorDigest,
} from './research-supervisor.helper';
import {
  assignmentIntent,
  requireProposal,
} from './research-supervision-lock.helper';
import type { AssignSupervisorDto } from './dto/university-research-supervisor.dto';

/** FR-018. Serialize capacity and proposal checks with assignment and audit. */
@Injectable()
export class UniversityResearchSupervisorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: UniversityResearchCapabilityService,
  ) {}

  async assign(
    context: ResearchActorContext,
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
    const stored =
      door === 'research' &&
      (await assignmentIntent(
        this.prisma,
        context.tenantId,
        project.organizationId,
        project.id,
        context.userId,
        dto.intent_id,
      ));
    // A stored act may be repeated after the proposal has moved on.
    if (!stored) requireProposal(project, dto);
    try {
      const decision = await this.prisma.$transaction(
        (tx: Prisma.TransactionClient) =>
          decideSupervisorAssignment(tx, this.capability, {
            context,
            project,
            dto,
            digest,
            door,
          }),
      );
      if (decision.kind === 'denied') throw supervisionDenial(decision.verdict);
      return {
        ...supervisorAssignmentView(decision.row),
        organization_id: project.organizationId,
        acted_by: context.userId,
      };
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }
}
