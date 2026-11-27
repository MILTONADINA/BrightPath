import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  InstitutionModelAppointmentEndDto,
  InstitutionModelAppointmentRecordDto,
} from './dto/university-appointments.dto';
import type { AcademicOfficePolicySource } from './university-tertiary-ports';
import type { StaffLeafAssignmentReader } from './university-staff-assignment.reader';
import {
  requireCoveringAssignment,
  requireCurrentPublishedUnit,
  requireOfficePolicy,
  resolveSeatChain,
  type AppointmentInterval,
} from './university-appointment-rules.helper';
import { appointmentView } from './university-office-fact.helper';
import {
  auditTertiary,
  lockVersionChain,
  tertiaryIntentConflict,
  versionConflict,
} from './university-structure-versions.helper';
import type { TertiaryLeafScope } from './university-tertiary-scope.helper';

/** The transactional body of UniversityAppointmentsService.record. */
export async function recordAppointmentInTx(
  tx: Prisma.TransactionClient,
  assignments: StaffLeafAssignmentReader,
  policy: AcademicOfficePolicySource,
  scope: TertiaryLeafScope,
  dto: InstitutionModelAppointmentRecordDto,
  interval: AppointmentInterval,
  digest: string,
) {
  const unit = await requireCurrentPublishedUnit(
    tx,
    scope,
    dto.unit_kind,
    dto.unit_version_id,
  );
  await lockVersionChain(
    tx,
    'academic_office_seat',
    scope.organizationId,
    `${unit.stableId}:${dto.office_code}`,
  );
  const assignment = await requireCoveringAssignment(
    tx,
    assignments,
    scope,
    dto.staff_id,
    interval,
  );
  const verdict = await requireOfficePolicy(policy, {
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    officeCode: dto.office_code,
    staffId: dto.staff_id,
    unitKind: dto.unit_kind,
    unitStableId: unit.stableId,
  });
  const chain = await resolveSeatChain(
    tx,
    scope,
    { unitStableId: unit.stableId, officeCode: dto.office_code },
    dto.supersedes_appointment_id ?? null,
    interval,
  );
  const created = await tx.academic_office_appointments.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      stable_id: chain.stableId ?? randomUUID(),
      version_no: chain.versionNo,
      supersedes_id: chain.supersedesId,
      office_code: dto.office_code,
      unit_kind: dto.unit_kind,
      unit_stable_id: unit.stableId,
      faculty_version_id:
        dto.unit_kind === 'faculty' ? dto.unit_version_id : null,
      department_version_id:
        dto.unit_kind === 'department' ? dto.unit_version_id : null,
      staff_id: dto.staff_id,
      staff_assignment_id: assignment.id,
      policy_ref: verdict.policyRef,
      effective_from: interval.from,
      effective_to: interval.to,
      intent_id: dto.intent_id,
      intent_digest: digest,
      created_by: scope.actorId,
    },
  });
  await auditTertiary(
    tx,
    scope,
    'appointment.recorded',
    'academic_office_appointment',
    created.id,
    {
      office_code: created.office_code,
      version_no: created.version_no,
      supersedes_id: created.supersedes_id,
      grants_changed: 0,
    },
  );
  return appointmentView(created);
}

/** The transactional body of UniversityAppointmentsService.end. */
export async function endAppointmentInTx(
  tx: Prisma.TransactionClient,
  scope: TertiaryLeafScope,
  id: string,
  dto: InstitutionModelAppointmentEndDto,
) {
  const where = {
    id,
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const changed = await tx.academic_office_appointments.updateMany({
    where: { ...where, ended_at: null },
    data: {
      ended_at: new Date(),
      ended_by: scope.actorId,
      end_reason: dto.end_reason.trim(),
    },
  });
  const row = await tx.academic_office_appointments.findFirstOrThrow({ where });
  if (changed.count === 0) {
    // Already ended: the same end replays; a different end is a conflict.
    if (
      row.ended_by === scope.actorId &&
      row.end_reason === dto.end_reason.trim()
    )
      return appointmentView(row);
    throw versionConflict('This appointment has already ended');
  }
  await auditTertiary(
    tx,
    scope,
    'appointment.ended',
    'academic_office_appointment',
    id,
    {
      intent_id: dto.intent_id,
      grants_changed: 0,
    },
  );
  return appointmentView(row);
}

/** An intent replay: the prior appointment for the same intent, or a conflict. */
export async function replayAppointment(
  prisma: PrismaService,
  scope: TertiaryLeafScope,
  intentId: string,
  digest: string,
) {
  const prior = await prisma.academic_office_appointments.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      intent_id: intentId,
    },
  });
  if (!prior) return null;
  if (prior.intent_digest !== digest) throw tertiaryIntentConflict();
  return appointmentView(prior);
}
