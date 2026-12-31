import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type {
  InstitutionModelAppointmentEndDto,
  InstitutionModelAppointmentListQueryDto,
  InstitutionModelAppointmentRecordDto,
} from './dto/university-appointments.dto';
import {
  ACADEMIC_OFFICE_POLICY,
  TERTIARY_CAPABILITY_GRANTS,
  requireTertiaryCapability,
  type AcademicOfficePolicySource,
  type TertiaryCapabilityGrantSource,
} from './university-tertiary-ports';
import {
  STAFF_LEAF_ASSIGNMENTS,
  type StaffLeafAssignmentReader,
} from './university-staff-assignment.reader';
import { appointmentInterval } from './university-appointment-rules.helper';
import { appointmentView } from './university-office-fact.helper';
import {
  endAppointmentInTx,
  recordAppointmentInTx,
  replayAppointment,
} from './university-appointments-write.helper';
import {
  boundedTertiaryLimit,
  idPage,
  isUniqueViolation,
  tertiaryIntentDigest,
  versionConflict,
} from './university-structure-versions.helper';
import {
  requireTertiaryLeaf,
  tertiaryOrganizationWhere,
  tertiaryResourceNotFound,
  type TertiaryLeafScope,
} from './university-tertiary-scope.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

type Capability = Parameters<typeof requireTertiaryCapability>[1]['capability'];

/**
 * features/feature-62 FR-018 / US-62.8: an academic-office appointment is one
 * effective-dated, versioned FACT bound to an exact current published unit and
 * a valid staff-to-leaf assignment. It creates or changes no grant; narrowing
 * or revoking a grant uses the separately authorized grant operations.
 */
@Injectable()
export class UniversityAppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(TERTIARY_CAPABILITY_GRANTS)
    private readonly grants: TertiaryCapabilityGrantSource,
    @Inject(ACADEMIC_OFFICE_POLICY)
    private readonly policy: AcademicOfficePolicySource,
    @Inject(STAFF_LEAF_ASSIGNMENTS)
    private readonly assignments: StaffLeafAssignmentReader,
  ) {}

  async record(
    context: UniversityAuthorizationContext,
    dto: InstitutionModelAppointmentRecordDto,
  ) {
    const scope = await requireTertiaryLeaf(
      this.prisma,
      context,
      dto.organization_id,
      'appointment.record',
    );
    await this.require(scope, 'tertiary.office.appointment.record');
    const interval = appointmentInterval(dto);
    const digest = tertiaryIntentDigest('appointment.record', scope, {
      office_code: dto.office_code,
      unit_kind: dto.unit_kind,
      unit_version_id: dto.unit_version_id,
      staff_id: dto.staff_id,
      effective_from: interval.from.toISOString(),
      effective_to: interval.to?.toISOString() ?? null,
      supersedes_appointment_id: dto.supersedes_appointment_id ?? null,
    });
    const replay = await replayAppointment(
      this.prisma,
      scope,
      dto.intent_id,
      digest,
    );
    if (replay) return replay;
    try {
      return await this.prisma.$transaction((tx) =>
        recordAppointmentInTx(
          tx,
          this.assignments,
          this.policy,
          scope,
          dto,
          interval,
          digest,
        ),
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await replayAppointment(
        this.prisma,
        scope,
        dto.intent_id,
        digest,
      );
      if (raced) return raced;
      throw versionConflict(
        'A concurrent replacement already changed this office',
      );
    }
  }

  async end(
    context: UniversityAuthorizationContext,
    id: string,
    dto: InstitutionModelAppointmentEndDto,
  ) {
    const found = await this.prisma.academic_office_appointments.findFirst({
      where: {
        id,
        tenant_id: context.tenantId,
        ...(await tertiaryOrganizationWhere(
          this.prisma,
          context,
          'appointment.end',
        )),
      },
      select: { organization_id: true },
    });
    if (!found)
      throw tertiaryResourceNotFound(
        'appointment.end',
        id,
        'Appointment not found',
      );
    const scope = await requireTertiaryLeaf(
      this.prisma,
      context,
      found.organization_id,
      'appointment.end',
    );
    await this.require(scope, 'tertiary.office.appointment.end');
    return this.prisma.$transaction((tx) =>
      endAppointmentInTx(tx, scope, id, dto),
    );
  }

  async list(
    context: UniversityAuthorizationContext,
    query: InstitutionModelAppointmentListQueryDto,
  ) {
    const scope = await requireTertiaryLeaf(
      this.prisma,
      context,
      query.organization_id,
      'appointment.read',
    );
    await this.require(scope, 'tertiary.office.appointment.read');
    const limit = boundedTertiaryLimit(query.limit);
    const rows = await this.prisma.academic_office_appointments.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        ...(query.unit_stable_id
          ? { unit_stable_id: query.unit_stable_id }
          : {}),
        ...(query.staff_id ? { staff_id: query.staff_id } : {}),
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...callerCursorArgs(query.cursor),
      take: limit + 1,
    });
    return idPage(rows.map(appointmentView), limit);
  }

  private require(scope: TertiaryLeafScope, capability: Capability) {
    return requireTertiaryCapability(this.grants, {
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      actorId: scope.actorId,
      capability,
      secondFactorVerified: scope.secondFactorVerified,
      impersonated: scope.impersonated,
    });
  }
}
