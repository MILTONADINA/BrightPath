import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { SupervisorChoicesQuery } from './dto/university-research-supervisor-records.dto';
import type { AssignSupervisorDto } from './dto/university-research-supervisor.dto';
import { lockAndProveFactor } from './research-act-fence.helper';
import type { ResearchActorContext } from './research-actor-context.helper';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import {
  linkedStaff,
  lockGrantedStaff,
} from './research-staff-records-scope.helper';
import type { UniversityAuthorizationContext as Actor } from './university-authorization-context.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { lockSupervisionProject } from './research-supervision-lock.helper';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import { UniversityResearchSupervisorService } from './university-research-supervisor.service';

const PAGE = 100;
@Injectable()
export class SupervisorProjectsService {
  constructor(
    private readonly db: PrismaService,
    private readonly authority: UniversityResearchCapabilityService,
    private readonly writer: UniversityResearchSupervisorService,
  ) {}
  async projects(
    actor: Actor,
    { organization_id, cursor }: SupervisorChoicesQuery,
  ) {
    assertScopeCoversOrganization(actor.organizationScope, organization_id);
    await this.authority.requireCapability(
      actor,
      RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN,
      organization_id,
    );
    const tenant_id = actor.tenantId;
    const rows = await this.db.research_projects.findMany({
      where: {
        tenant_id,
        ...(cursor ? { id: { gt: cursor } } : {}),
        student_program_enrollments: {
          is: { tenant_id, programs: { is: { tenant_id, organization_id } } },
        },
      },
      select: { id: true, title: true, proposal_version: true },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    });
    return {
      pagination: 'LIVE_KEYSET' as const,
      projects: rows.slice(0, PAGE).map((row) => ({
        id: row.id,
        label: row.title,
        version: row.proposal_version,
      })),
      next_cursor: rows.length > PAGE ? rows[PAGE - 1].id : null,
    };
  }
  assign(actor: ResearchActorContext, id: string, body: AssignSupervisorDto) {
    return this.writer.assign(actor, id, body, 'school');
  }
  private async scope(actor: Actor, id: string) {
    const project = await loadProjectForCaller(this.db, actor, id);
    await this.authority.requireCapability(
      actor,
      RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN,
      project.organizationId,
    );
    return {
      tenant_id: actor.tenantId,
      organization_id: project.organizationId,
      project_id: project.id,
    };
  }
  async list(actor: Actor, id: string, supervisor_id: string) {
    const scope = await this.scope(actor, id);
    const now = new Date();
    const items = await this.db.supervisor_assignments.findMany({
      where: {
        ...scope,
        supervisor_id,
        valid_from: { lte: now },
        OR: [{ valid_to: null }, { valid_to: { gt: now } }],
      },
      select: { id: true, role: true },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    });
    if (items.length > PAGE)
      throw new ConflictException('Too many active assignments');
    return { items };
  }
  async end(
    actor: ResearchActorContext,
    projectId: string,
    id: string,
    reason: string,
  ) {
    if (!reason.trim()) throw new BadRequestException('Reason required');
    const scope = await this.scope(actor, projectId);
    const where = { ...scope, id };
    return this.db.$transaction(async (tx) => {
      const ref = await tx.supervisor_assignments.findFirst({
        where,
        select: { supervisor_id: true },
      });
      if (!ref) throw new NotFoundException('Assignment not found');
      await lockAndProveFactor(tx, actor, scope.organization_id);
      const staff = await lockGrantedStaff(tx, actor, ref.supervisor_id);
      if (staff.organization_id !== scope.organization_id)
        throw new NotFoundException('Assignment not found');
      const locked = await lockSupervisionProject(
        tx,
        scope.tenant_id,
        scope.organization_id,
        projectId,
        ref.supervisor_id,
      );
      await this.authority.requireCapability(
        actor,
        RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN,
        scope.organization_id,
        undefined,
        tx,
      );
      const row = await tx.supervisor_assignments.findFirst({ where });
      if (!row) throw new NotFoundException('Assignment not found');
      if (row.proposal_version !== locked.proposal_version)
        throw new ConflictException('Proposal changed');
      if (
        linkedStaff(staff, actor.userId) ||
        row.recorded_by.toLowerCase() === actor.userId.toLowerCase()
      )
        throw new ForbiddenException(
          'A different holder must end the assignment',
        );
      // Already ended: the stored row, once.
      if (row.valid_to) return row;
      const clock = new Date();
      if (clock < row.valid_from)
        throw new ConflictException('Assignment has not started');
      // The stored window must be non-empty, also within its first millisecond.
      const now = new Date(
        Math.max(clock.getTime(), row.valid_from.getTime() + 1),
      );
      const ended = await tx.supervisor_assignments.update({
        where,
        data: { valid_to: now },
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: scope.tenant_id,
          school_id: scope.organization_id,
          user_id: actor.userId,
          resource_type: 'research_supervisor_assignment',
          resource_id: row.id,
          action: 'research.supervisor.ended',
          status: 'success',
          changes: { reason: reason.trim() },
        },
      });
      return ended;
    });
  }
}
