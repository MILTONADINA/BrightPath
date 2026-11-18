import { randomUUID } from 'node:crypto';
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
import {
  appointmentInterval,
  requireCoveringAssignment,
  requireCurrentPublishedUnit,
  requireOfficePolicy,
  resolveSeatChain,
} from './university-appointment-rules.helper';
import { appointmentView } from './university-office-fact.helper';
import {
  auditTertiary,
  boundedTertiaryLimit,
  idPage,
  isUniqueViolation,
  lockVersionChain,
  tertiaryIntentConflict,
  tertiaryIntentDigest,
  versionConflict,
} from './university-structure-versions.helper';
import {
  requireTertiaryLeaf,
  tertiaryOrganizationWhere,
  tertiaryResourceNotFound,
  type TertiaryLeafScope,
} from './university-tertiary-scope.helper';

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
    @Inject(TERTIARY_CAPABILITY_GRANTS) private readonly grants: TertiaryCapabilityGrantSource,
    @Inject(ACADEMIC_OFFICE_POLICY) private readonly policy: AcademicOfficePolicySource,
    @Inject(STAFF_LEAF_ASSIGNMENTS) private readonly assignments: StaffLeafAssignmentReader,
  ) {}

  async record(context: UniversityAuthorizationContext, dto: InstitutionModelAppointmentRecordDto) {
    const scope = await requireTertiaryLeaf(this.prisma, context, dto.organization_id, 'appointment.record');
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
    const replay = await this.replay(scope, dto.intent_id, digest);
    if (replay) return replay;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const unit = await requireCurrentPublishedUnit(tx, scope, dto.unit_kind, dto.unit_version_id);
        await lockVersionChain(tx, 'academic_office_seat', scope.organizationId, `${unit.stableId}:${dto.office_code}`);
        const assignment = await requireCoveringAssignment(tx, this.assignments, scope, dto.staff_id, interval);
        const verdict = await requireOfficePolicy(this.policy, {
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
            faculty_version_id: dto.unit_kind === 'faculty' ? dto.unit_version_id : null,
            department_version_id: dto.unit_kind === 'department' ? dto.unit_version_id : null,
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
        await auditTertiary(tx, scope, 'appointment.recorded', 'academic_office_appointment', created.id, {
          office_code: created.office_code,
          version_no: created.version_no,
          supersedes_id: created.supersedes_id,
          grants_changed: 0,
        });
        return appointmentView(created);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.replay(scope, dto.intent_id, digest);
      if (raced) return raced;
      throw versionConflict('A concurrent replacement already changed this office');
    }
  }

  async end(context: UniversityAuthorizationContext, id: string, dto: InstitutionModelAppointmentEndDto) {
    const found = await this.prisma.academic_office_appointments.findFirst({
      where: { id, tenant_id: context.tenantId, ...(await tertiaryOrganizationWhere(this.prisma, context, 'appointment.end')) },
      select: { organization_id: true },
    });
    if (!found) throw tertiaryResourceNotFound('appointment.end', id, 'Appointment not found');
    const scope = await requireTertiaryLeaf(this.prisma, context, found.organization_id, 'appointment.end');
    await this.require(scope, 'tertiary.office.appointment.end');
    return this.prisma.$transaction(async (tx) => {
      const where = { id, tenant_id: scope.tenantId, organization_id: scope.organizationId };
      const changed = await tx.academic_office_appointments.updateMany({
        where: { ...where, ended_at: null },
        data: { ended_at: new Date(), ended_by: scope.actorId, end_reason: dto.end_reason.trim() },
      });
      const row = await tx.academic_office_appointments.findFirstOrThrow({ where });
      if (changed.count === 0) {
        // Already ended: the same end replays; a different end is a conflict.
        if (row.ended_by === scope.actorId && row.end_reason === dto.end_reason.trim()) return appointmentView(row);
        throw versionConflict('This appointment has already ended');
      }
      await auditTertiary(tx, scope, 'appointment.ended', 'academic_office_appointment', id, {
        intent_id: dto.intent_id,
        grants_changed: 0,
      });
      return appointmentView(row);
    });
  }

  async list(context: UniversityAuthorizationContext, query: InstitutionModelAppointmentListQueryDto) {
    const scope = await requireTertiaryLeaf(this.prisma, context, query.organization_id, 'appointment.read');
    await this.require(scope, 'tertiary.office.appointment.read');
    const limit = boundedTertiaryLimit(query.limit);
    const rows = await this.prisma.academic_office_appointments.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        ...(query.unit_stable_id ? { unit_stable_id: query.unit_stable_id } : {}),
        ...(query.staff_id ? { staff_id: query.staff_id } : {}),
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      take: limit + 1,
    });
    return idPage(rows.map(appointmentView), limit);
  }

  private require(scope: TertiaryLeafScope, capability: Capability) {
    return requireTertiaryCapability(this.grants, { tenantId: scope.tenantId, organizationId: scope.organizationId, actorId: scope.actorId, capability });
  }

  private async replay(scope: TertiaryLeafScope, intentId: string, digest: string) {
    const prior = await this.prisma.academic_office_appointments.findFirst({
      where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, intent_id: intentId },
    });
    if (!prior) return null;
    if (prior.intent_digest !== digest) throw tertiaryIntentConflict();
    return appointmentView(prior);
  }
}
