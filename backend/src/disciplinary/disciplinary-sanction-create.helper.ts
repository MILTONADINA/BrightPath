import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertStudentInTenant } from '../counseling/counseling.helpers';
import {
  assertIncidentInTenant,
  assertHearingInTenant,
} from './disciplinary.helpers';
import {
  assertSanctionFindingValid,
  assertSanctionHasHearing,
  assertApproverActive,
  assertExecutorNotDecisionMaker,
} from './conduct/conduct-sanction-gate';
import { assertOutcomePermittedByPolicy } from './conduct/conduct-outcome-policy.gate';
import { assertConflictCleared } from './conduct/conduct-conflict-gate';
import { assertConductRightsGovern } from './conduct/conduct-rights.gate';

/**
 * Every gate a sanction must pass before it is persisted. Extracted from
 * DisciplinaryHearingsService to keep that service under its line cap.
 */
export async function assertSanctionCreatable(
  prisma: PrismaService,
  data: Prisma.disciplinary_sanctionsUncheckedCreateInput,
): Promise<void> {
  // R8-10: validate every client-supplied FK against the caller's tenant
  // before create, else findSanctions' include leaks tenant-B's student PII.
  await assertIncidentInTenant(prisma, data.tenant_id, data.incident_id);
  await assertStudentInTenant(prisma, data.tenant_id, data.student_id);
  // US-60.5 / FR-007: fail closed; a sanction is always bound to a finding.
  assertSanctionHasHearing(data.hearing_id);
  await assertHearingInTenant(prisma, data.tenant_id, data.hearing_id);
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
}
