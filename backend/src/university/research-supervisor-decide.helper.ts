/** FR-018 / FR-038 / FR-039: the assignment's writing transaction. */
import type { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import type { AssignSupervisorDto } from './dto/university-research-supervisor.dto';
import type { ResearchActorContext } from './research-actor-context.helper';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import {
  isLearner,
  lower,
  projectParties,
  staffAccounts,
} from './research-own-project.helper';
import {
  linkedStaff,
  lockGrantedStaff,
} from './research-staff-records-scope.helper';
import {
  assignmentIntent,
  lockReviewedProposal,
} from './research-supervision-lock.helper';
import type { SupervisionVerdict } from './research-supervision-eligibility.helper';
import { supervisionVerdict } from './research-supervisor-facts.helper';
import type { SupervisorAssignmentRow } from './research-supervisor.helper';
import type { UniversityResearchCapabilityService } from './university-research-capability.service';
import { intentConflict } from './university-research-progress.helper';
import type { ResearchProjectInScope } from './university-research-project-scope.helper';

type Db = Prisma.TransactionClient;
type Refused = Extract<SupervisionVerdict, { ok: false }>;

export type SupervisorDecision =
  | { kind: 'written'; row: SupervisorAssignmentRow }
  | { kind: 'denied'; verdict: Refused };

export interface SupervisorAct {
  context: ResearchActorContext;
  project: ResearchProjectInScope;
  dto: AssignSupervisorDto;
  digest: string;
  door: 'school' | 'research';
}

const refused = (code: Refused['code']): Refused => ({
  ok: false,
  code,
  pendingDecision: null,
  continuityRequired: false,
});

export async function decideSupervisorAssignment(
  tx: Db,
  capability: UniversityResearchCapabilityService,
  act: SupervisorAct,
): Promise<SupervisorDecision> {
  const { context, project, dto, digest, door } = act;
  const { tenantId, userId } = context;
  await capability.fence(
    tx,
    context,
    RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN,
    project.organizationId,
  );
  if (door === 'school') {
    await lockGrantedStaff(tx, context, dto.supervisor_id);
    await lockReviewedProposal(tx, project, dto);
  }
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
  if (door === 'research') {
    await lockReviewedProposal(tx, project, dto);
  }
  const verdict = await assignmentVerdict(tx, act);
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
      valid_from: new Date(),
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

/**
 * Nobody appoints themselves (FR-069) or supervises their own project, and an
 * examiner of the project is not made its supervisor. The appointee's account
 * is read from the store, so the letter case of the sent id cannot matter.
 */
async function assignmentVerdict(tx: Db, act: SupervisorAct) {
  const { context, project, dto } = act;
  const supervisor = await tx.staff.findFirst({
    where: {
      id: dto.supervisor_id,
      tenant_id: context.tenantId,
      organization_id: project.organizationId,
      deleted_at: null,
    },
    select: { id: true, user_id: true, profile_id: true },
  });
  if (!supervisor || linkedStaff(supervisor, context.userId))
    return refused('SUPERVISOR_NOT_ELIGIBLE');
  const parties = await projectParties(tx, project);
  const accounts = await staffAccounts(tx, context.tenantId, supervisor.id);
  if (
    isLearner(parties, context.userId) ||
    accounts.some((account) => isLearner(parties, account)) ||
    parties.examinerStaff.has(lower(supervisor.id)) ||
    accounts.some((account) => parties.examinerAccounts.has(account))
  )
    return refused('CONFLICT_OF_INTEREST');
  return supervisionVerdict(tx, context.tenantId, project, dto, Date.now());
}
