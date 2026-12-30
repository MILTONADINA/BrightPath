import { Logger } from '@nestjs/common';
import type { academic_office_appointments } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { StaffLeafAssignmentReader } from './university-staff-assignment.reader';
import type { AcademicOfficeCode } from './university-tertiary-ports';
import { hashTertiaryReference } from './university-tertiary-scope.helper';

/**
 * features/feature-62 FR-018 / SC-006: office-dependent operations recheck the
 * office FACT and its interval at the protected boundary, on every request.
 * Ending, expiring or superseding the appointment, or losing the underlying
 * staff-to-leaf assignment, denies the next request even if stale grant data
 * remains. This helper never consults or changes a grant: an operation that is
 * office-dependent must ALSO hold its own capability grant.
 */

const logger = new Logger('OfficeFact');

export interface OfficeFactRequest {
  tenantId: string;
  organizationId: string;
  staffId: string;
  officeCode: AcademicOfficeCode;
  unitStableId: string;
  at?: Date;
}

type AppointmentReader = Pick<PrismaService, 'academic_office_appointments'>;

/** Returns the current appointment id, or throws 403 TERTIARY.OFFICE.NOT_HELD. */
export async function assertCurrentOffice(
  prisma: AppointmentReader,
  assignments: StaffLeafAssignmentReader,
  request: OfficeFactRequest,
): Promise<string> {
  const at = request.at ?? new Date();
  const appointment = await prisma.academic_office_appointments.findFirst({
    where: {
      tenant_id: request.tenantId,
      organization_id: request.organizationId,
      staff_id: request.staffId,
      office_code: request.officeCode,
      unit_stable_id: request.unitStableId,
      ended_at: null,
      effective_from: { lte: at },
      OR: [{ effective_to: null }, { effective_to: { gt: at } }],
    },
    orderBy: { version_no: 'desc' },
    select: { id: true, staff_assignment_id: true },
  });
  const superseded = appointment
    ? await prisma.academic_office_appointments.findFirst({
        where: {
          tenant_id: request.tenantId,
          organization_id: request.organizationId,
          supersedes_id: appointment.id,
        },
        select: { id: true },
      })
    : null;
  const assignment =
    appointment && !superseded
      ? await assignments.currentAssignment(
          request.tenantId,
          request.organizationId,
          request.staffId,
          at,
          appointment.staff_assignment_id,
        )
      : null;
  if (!appointment || superseded || !assignment) {
    logger.warn(
      JSON.stringify({
        event: 'office_fact_denied',
        office: request.officeCode,
        ref: hashTertiaryReference(
          `${request.organizationId}:${request.unitStableId}`,
        ),
      }),
    );
    throw new DomainException(
      ErrorCode.TERTIARY_OFFICE_NOT_HELD,
      'This action needs a current office appointment',
    );
  }
  return appointment.id;
}

type AppointmentRow = academic_office_appointments;

export function appointmentView(row: AppointmentRow) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    stable_id: row.stable_id,
    version_no: row.version_no,
    supersedes_id: row.supersedes_id,
    office_code: row.office_code,
    unit_kind: row.unit_kind,
    unit_stable_id: row.unit_stable_id,
    unit_version_id: (row.faculty_version_id ??
      row.department_version_id) as string,
    staff_id: row.staff_id,
    policy_ref: row.policy_ref,
    effective_from: row.effective_from.toISOString(),
    effective_to: row.effective_to ? row.effective_to.toISOString() : null,
    ended_at: row.ended_at ? row.ended_at.toISOString() : null,
    end_reason: row.end_reason,
    created_at: row.created_at.toISOString(),
    authority_effect: 'none' as const,
  };
}
