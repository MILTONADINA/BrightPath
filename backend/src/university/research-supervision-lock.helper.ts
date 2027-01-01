import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { bindSupervisionApproval } from './research-supervision-eligibility.helper';
import type { ResearchProjectInScope } from './university-research-project-scope.helper';
import type { AssignSupervisorDto } from './dto/university-research-supervisor.dto';
import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/** Lock every link that can move the project while a supervisor act waits. */
export async function lockSupervisionProject(
  tx: Prisma.TransactionClient,
  tenant: string,
  school: string,
  project: string,
  supervisor: string,
) {
  const [current] = await tx.$queryRaw<
    {
      proposal_version: number;
      academic_program_id: string;
      student_id: string;
    }[]
  >`
    SELECT r.proposal_version, r.academic_program_id, e.student_id
    FROM public.staff s
    JOIN public.programs p ON p.tenant_id=s.tenant_id AND p.organization_id=s.organization_id
    JOIN public.student_program_enrollments e ON e.tenant_id=p.tenant_id AND e.program_id=p.id
    JOIN public.research_projects r ON r.tenant_id=e.tenant_id AND r.student_program_enrollment_id=e.id
    JOIN public.academic_programs a ON a.tenant_id=r.tenant_id AND a.id=r.academic_program_id
    JOIN public.academic_departments d ON d.tenant_id=a.tenant_id AND d.id=a.department_id
    JOIN public.faculties f ON f.tenant_id=d.tenant_id AND f.id=d.faculty_id AND f.organization_id=p.organization_id
    WHERE s.tenant_id=${tenant}::uuid AND s.organization_id=${school}::uuid
      AND s.id=${supervisor}::uuid AND s.deleted_at IS NULL AND r.id=${project}::uuid
    FOR UPDATE OF s,r,e,p,a,d,f`;
  if (!current) throw new NotFoundException('Research project not found');
  return current;
}

export async function assignmentIntent(
  db: Pick<Prisma.TransactionClient, 'supervisor_assignments'>,
  tenant_id: string,
  organization_id: string,
  project_id: string,
  recorded_by: string,
  intent_id: string,
) {
  return db.supervisor_assignments.findFirst({
    where: { tenant_id, organization_id, project_id, recorded_by, intent_id },
  });
}
export function requireProposal(
  project: ResearchProjectInScope,
  dto: AssignSupervisorDto,
) {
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
}

export async function lockReviewedProposal(
  tx: Prisma.TransactionClient,
  project: ResearchProjectInScope,
  dto: AssignSupervisorDto,
) {
  const current = await lockSupervisionProject(
    tx,
    project.tenantId,
    project.organizationId,
    project.id,
    dto.supervisor_id,
  );
  if (
    current.proposal_version !== dto.proposal_version ||
    current.academic_program_id !== project.programId ||
    current.student_id !== project.studentId
  )
    throw new DomainException(
      ErrorCode.RESEARCH_VERSION_CONFLICT,
      'Project changed during approval',
    );
}
