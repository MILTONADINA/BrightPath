import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertStudentInSchoolScope } from '../counseling/counseling.helpers';
import { DISCIPLINE_MANAGE_ROLES } from './disciplinary-access';
import {
  type DisciplineActor,
  auditDiscipline,
  incidentLeafWhere,
  resolveDisciplineScope,
} from './disciplinary-sanction-update.helper';
import { CreateSanctionDto } from './dto/disciplinary.dto';
import {
  assertSanctionFindingValid,
  assertSanctionHasHearing,
  assertApproverActive,
  assertExecutorNotDecisionMaker,
} from './conduct/conduct-sanction-gate';
import { assertOutcomePermittedByPolicy } from './conduct/conduct-outcome-policy.gate';
import { assertConflictCleared } from './conduct/conduct-conflict-gate';
import { assertConductRightsGovern } from './conduct/conduct-rights.gate';
import { assertSanctionExecutable } from './conduct/conduct-outcome-execution.gate';

/**
 * The server-built sanction row. It is assembled ONLY from the validated
 * CreateSanctionDto plus server-derived tenant, executor and approver; the
 * client can set neither tenant_id nor status (FR-003 / FR-020) and the
 * row starts at the column default status.
 */
export type SanctionRecord = Prisma.disciplinary_sanctionsUncheckedCreateInput;

/**
 * FR-020: create a sanction predicated on tenant AND the school leaf. The
 * incident must be live and in the caller's schools, the student must be in the
 * caller's schools AND be the incident's student (no cross-learner binding).
 * Every conduct gate runs before one transaction writes the row plus its audit.
 */
export async function createScopedSanction(
  prisma: PrismaService,
  actor: DisciplineActor,
  dto: Omit<CreateSanctionDto, 'approval_reference' | 'approver_user_id'>,
  approval: { approvalReference: string; approverId: string },
) {
  const scope = await resolveDisciplineScope(
    prisma,
    actor,
    DISCIPLINE_MANAGE_ROLES,
  );
  const incident = await prisma.behavior_incidents.findFirst({
    where: { id: dto.incident_id, ...incidentLeafWhere(actor.tenantId, scope) },
    select: { id: true, student_id: true },
  });
  if (!incident) throw new NotFoundException('Incident not found');
  await assertStudentInSchoolScope(
    prisma,
    actor.tenantId,
    dto.student_id,
    scope,
  );
  if (incident.student_id !== dto.student_id) {
    throw new NotFoundException('Incident not found');
  }
  if (dto.hearing_id) {
    // The hearing is reached only through the scoped incident (school leaf).
    const hearing = await prisma.disciplinary_hearings.findFirst({
      where: {
        id: dto.hearing_id,
        tenant_id: actor.tenantId,
        incident_id: incident.id,
      },
      select: { id: true },
    });
    if (!hearing) throw new NotFoundException('Hearing not found');
  }
  const data: SanctionRecord = {
    tenant_id: actor.tenantId,
    incident_id: incident.id,
    student_id: incident.student_id,
    hearing_id: dto.hearing_id,
    sanction_type: dto.sanction_type,
    start_date: new Date(dto.start_date),
    end_date: dto.end_date ? new Date(dto.end_date) : undefined,
    duration_days: dto.duration_days,
    conditions: dto.conditions,
    notes: dto.notes,
    approval_reference: approval.approvalReference,
    approved_by: approval.approverId,
    imposed_by: actor.actorId,
  };
  await assertSanctionCreatable(prisma, data);
  return prisma.$transaction(async (tx) => {
    const sanction = await tx.disciplinary_sanctions.create({ data });
    await auditDiscipline(
      tx,
      actor,
      'discipline.sanction.created',
      'disciplinary_sanction',
      sanction.id,
    );
    return sanction;
  });
}

/**
 * Every gate a sanction must pass before it is persisted. Extracted from
 * DisciplinaryHearingsService to keep that service under its line cap. The
 * scope (tenant AND school leaf) of incident and student was proven by
 * createScopedSanction before this runs.
 */
export async function assertSanctionCreatable(
  prisma: PrismaService,
  data: SanctionRecord,
): Promise<void> {
  // US-60.5 / FR-007: fail closed; a sanction is always bound to a finding.
  assertSanctionHasHearing(data.hearing_id);
  // US-60.5 / FR-012: a sanction applies only to a valid, unstayed finding.
  await assertSanctionFindingValid(prisma, data.tenant_id, data.hearing_id);
  // FR-017 / US-60.7: no protected right of the case is bypassed by local
  // custom or skipped, and a restorative process is never imposed as a sanction.
  await assertConductRightsGovern(prisma, data.tenant_id, {
    incidentId: data.incident_id,
    hearingId: data.hearing_id,
    outcomes: [data.sanction_type],
  });
  // FR-007 / FR-015: the sanction type is permitted by the school's conduct policy.
  await assertOutcomePermittedByPolicy(
    prisma,
    data.tenant_id,
    data.student_id,
    data.sanction_type,
  );
  // US-60.5 / FR-012: the approver is a current, active user of this school.
  await assertApproverActive(
    prisma,
    data.tenant_id,
    data.approved_by,
    data.student_id,
  );
  // FR-009 / FR-012 / US-60.5: the executor (the imposing actor) must hold a
  // current, unconflicted conflict-register check for this case.
  await assertConflictCleared(
    prisma,
    data.tenant_id,
    data.incident_id,
    data.imposed_by,
    'executor',
  );
  // FR-012 / US-60.5: the decision maker of this finding cannot execute its sanction.
  await assertExecutorNotDecisionMaker(
    prisma,
    data.tenant_id,
    data.hearing_id,
    data.imposed_by,
  );
  // FR-007 / FR-012: the approved outcome satisfies the execution policy: no
  // fine on the sanction, counseling is never a sanction, the approver is not
  // the executor and the exact type is permitted by the policy in force.
  await assertSanctionExecutable(
    prisma,
    data.tenant_id,
    {
      hearing_id: data.hearing_id,
      incident_id: data.incident_id,
      student_id: data.student_id,
      sanction_type: data.sanction_type,
      approved_by: data.approved_by,
      approval_reference: data.approval_reference,
      start_date: data.start_date,
      end_date: data.end_date,
      duration_days: data.duration_days,
      conditions: data.conditions,
      fine_amount: data.fine_amount,
    },
    data.imposed_by,
    { protectedRightsConflict: false },
  );
}
