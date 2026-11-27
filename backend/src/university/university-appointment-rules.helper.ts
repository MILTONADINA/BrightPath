import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { InstitutionModelAppointmentRecordDto } from './dto/university-appointments.dto';
import type {
  AcademicOfficePolicySource,
  AcademicOfficePolicyVerdict,
} from './university-tertiary-ports';
import type {
  StaffLeafAssignment,
  StaffLeafAssignmentReader,
} from './university-staff-assignment.reader';
import {
  structureRefusal,
  versionConflict,
} from './university-structure-versions.helper';
import type { TertiaryLeafScope } from './university-tertiary-scope.helper';

/**
 * features/feature-62 FR-018: the checks an office appointment must pass
 * before it is recorded. Each one refuses before commit; none of them reads
 * or writes a grant.
 */

const OFFICE_UNIT: Record<string, 'faculty' | 'department'> = {
  DEAN: 'faculty',
  ASSOCIATE_DEAN: 'faculty',
  DEPARTMENT_CHAIR: 'department',
  DEPUTY_DEPARTMENT_CHAIR: 'department',
};

export interface AppointmentInterval {
  from: Date;
  to: Date | null;
}

export function appointmentInterval(
  dto: InstitutionModelAppointmentRecordDto,
): AppointmentInterval {
  const from = new Date(dto.effective_from);
  const to = dto.effective_to ? new Date(dto.effective_to) : null;
  if (OFFICE_UNIT[dto.office_code] !== dto.unit_kind)
    throw new BadRequestException('This office belongs to another unit kind');
  if (to && to <= from)
    throw new BadRequestException('effective_to must be after effective_from');
  return { from, to };
}

/** The exact unit version must be in this leaf, published and current. */
export async function requireCurrentPublishedUnit(
  tx: Prisma.TransactionClient,
  scope: TertiaryLeafScope,
  unitKind: 'faculty' | 'department',
  unitVersionId: string,
): Promise<{ stableId: string }> {
  const where = {
    id: unitVersionId,
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const unit =
    unitKind === 'faculty'
      ? await tx.faculty_versions.findFirst({
          where,
          select: { stable_id: true, publication_state: true },
        })
      : await tx.department_versions.findFirst({
          where,
          select: { stable_id: true, publication_state: true },
        });
  if (!unit) throw new NotFoundException('Unit version not found');
  const headWhere = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    stable_id: unit.stable_id,
    publication_state: 'published',
  };
  const head =
    unitKind === 'faculty'
      ? await tx.faculty_versions.findFirst({
          where: headWhere,
          orderBy: { version_no: 'desc' },
          select: { id: true },
        })
      : await tx.department_versions.findFirst({
          where: headWhere,
          orderBy: { version_no: 'desc' },
          select: { id: true },
        });
  if (unit.publication_state !== 'published' || head?.id !== unitVersionId)
    throw structureRefusal(
      'The unit version is not the current published version',
      'unit_not_current',
    );
  return { stableId: unit.stable_id };
}

/** Staff of this leaf with a valid assignment covering the whole interval. */
export async function requireCoveringAssignment(
  tx: Prisma.TransactionClient,
  assignments: StaffLeafAssignmentReader,
  scope: TertiaryLeafScope,
  staffId: string,
  interval: AppointmentInterval,
): Promise<StaffLeafAssignment> {
  const staff = await tx.staff.findFirst({
    where: {
      id: staffId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!staff) throw new NotFoundException('Staff member not found');
  const assignment = await assignments.currentAssignment(
    scope.tenantId,
    scope.organizationId,
    staffId,
    interval.from,
  );
  const coversEnd =
    assignment &&
    (assignment.effectiveTo === null ||
      (interval.to !== null && interval.to <= assignment.effectiveTo));
  if (!assignment || !coversEnd)
    throw new DomainException(
      ErrorCode.TERTIARY_ASSIGNMENT_INVALID,
      'The staff member has no valid assignment to this school for the whole appointment',
    );
  return assignment;
}

/** Selected qualification + conflict policy; a missing policy refuses. */
export async function requireOfficePolicy(
  source: AcademicOfficePolicySource,
  request: Parameters<AcademicOfficePolicySource['evaluate']>[0],
): Promise<AcademicOfficePolicyVerdict> {
  let verdict: AcademicOfficePolicyVerdict | null = null;
  try {
    verdict = await source.evaluate(request);
  } catch {
    verdict = null;
  }
  if (!verdict || !verdict.qualified)
    throw new DomainException(
      ErrorCode.TERTIARY_QUALIFICATION_MISSING,
      'The selected office policy does not confirm the required qualification',
    );
  if (!verdict.conflictFree)
    throw new DomainException(
      ErrorCode.TERTIARY_OFFICE_CONFLICT,
      'The office policy reports a conflict of authority',
    );
  return verdict;
}

/**
 * One current holder per office seat (unit + office). A replacement must name
 * the exact current appointment; otherwise any open overlapping holder is a
 * conflict. Returns the chain position for the new row.
 */
export async function resolveSeatChain(
  tx: Prisma.TransactionClient,
  scope: TertiaryLeafScope,
  seat: { unitStableId: string; officeCode: string },
  supersedesId: string | null,
  interval: AppointmentInterval,
): Promise<{
  stableId: string | null;
  versionNo: number;
  supersedesId: string | null;
}> {
  const open = await tx.academic_office_appointments.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      unit_stable_id: seat.unitStableId,
      office_code: seat.officeCode,
      ended_at: null,
      OR: [{ effective_to: null }, { effective_to: { gt: interval.from } }],
    },
    select: {
      id: true,
      stable_id: true,
      version_no: true,
      supersedes_id: true,
    },
    orderBy: { version_no: 'desc' },
    take: 20,
  });
  const successorIds = new Set(
    open.map((row) => row.supersedes_id).filter(Boolean),
  );
  const current = open.filter((row) => !successorIds.has(row.id));
  if (!supersedesId) {
    if (current.length > 0)
      throw new DomainException(
        ErrorCode.TERTIARY_OFFICE_CONFLICT,
        'This office already has a current holder; replace that appointment instead',
      );
    return { stableId: null, versionNo: 1, supersedesId: null };
  }
  const base = current.find((row) => row.id === supersedesId);
  if (!base)
    throw versionConflict(
      'The appointment being replaced is no longer current',
    );
  return {
    stableId: base.stable_id,
    versionNo: base.version_no + 1,
    supersedesId: base.id,
  };
}
