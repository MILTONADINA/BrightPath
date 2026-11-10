import type { Prisma } from '@prisma/client';
import type { ResearchProjectInScope } from './university-research-project-scope.helper';
import {
  evaluateSupervisionAssignment,
  type SupervisionVerdict,
} from './research-supervision-eligibility.helper';
import { toSupervisionRule } from './research-supervisor.helper';
import type { AssignSupervisorDto } from './dto/university-research-supervisor.dto';
import {
  assertWithinReadBound,
  boundedTake,
} from '../common/bounded-read.helper';
import { RESEARCH_FACT_READ_BOUND } from './research-read-bound.helper';

type Db = Prisma.TransactionClient;

/**
 * Loads the programme rule, the supervisor's qualifications and declared
 * conflicts, the current load and the proposal approval, all inside tenant and
 * school predicates, then decides the assignment with the pure verdict. Runs in
 * the caller's locked transaction, so the load it reads is the committed load.
 */
export async function supervisionVerdict(
  tx: Db,
  tenantId: string,
  project: ResearchProjectInScope,
  dto: AssignSupervisorDto,
  now: number,
): Promise<SupervisionVerdict> {
  const scope = {
    tenant_id: tenantId,
    organization_id: project.organizationId,
  };
  const current = [
    { valid_from: { lte: new Date(now) } },
    { OR: [{ valid_to: null }, { valid_to: { gt: new Date(now) } }] },
  ];
  const ruleRow = await tx.supervision_rules.findFirst({
    where: {
      ...scope,
      programme_id: project.programId,
      AND: [
        { valid_from: { lte: new Date(now) } },
        { OR: [{ valid_to: null }, { valid_to: { gt: new Date(now) } }] },
      ],
    },
    orderBy: { version: 'desc' },
  });
  const qualifications = assertWithinReadBound(
    await tx.staff_research_qualifications.findMany({
      where: { ...scope, staff_id: dto.supervisor_id },
      take: boundedTake(RESEARCH_FACT_READ_BOUND),
    }),
    RESEARCH_FACT_READ_BOUND,
    'Supervisor qualifications',
  );
  const conflicts = assertWithinReadBound(
    await tx.supervisor_conflict_declarations.findMany({
      where: { ...scope, staff_id: dto.supervisor_id },
      select: { person_id: true },
      take: boundedTake(RESEARCH_FACT_READ_BOUND),
    }),
    RESEARCH_FACT_READ_BOUND,
    'Supervisor conflict declarations',
  );
  const currentLoad = await tx.supervisor_assignments.count({
    where: { ...scope, supervisor_id: dto.supervisor_id, AND: current },
  });
  const approved = await tx.research_proposal_versions.findFirst({
    where: {
      tenant_id: tenantId,
      project_id: project.id,
      version: dto.proposal_version,
      transition: 'approved',
    },
    select: { id: true },
  });
  return evaluateSupervisionAssignment(
    toSupervisionRule(ruleRow, project.programId),
    {
      supervisorId: dto.supervisor_id,
      qualifications: qualifications.map((row) => ({
        code: row.code,
        validFrom: row.valid_from.getTime(),
        validTo: row.valid_to === null ? null : row.valid_to.getTime(),
      })),
      declaredConflictPersonIds: conflicts.map((row) => row.person_id),
      currentLoad,
    },
    {
      studentId: project.studentId,
      now,
      proposalReviewed: approved !== null,
      role: dto.role,
    },
  );
}
