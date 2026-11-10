import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { RecordIntegrityIncidentDto } from './dto/university-exam-integrity.dto';
import {
  incidentStatusFor,
  projectIncident,
} from './university-exam-integrity.helper';

/**
 * FR-018 integrity incidents. A suspicion is recorded as 'suspected' only; a
 * substitution attempt is recorded as 'denied' and changes no seat, learner or
 * exam version. Evidence is written to its own partition in the same
 * transaction; ordinary reads never return it.
 */
@Injectable()
export class UniversityExamIntegrityService {
  constructor(private readonly prisma: PrismaService) {}

  async recordIncident(
    context: UniversityAuthorizationContext,
    dto: RecordIntegrityIncidentDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return this.sameOrConflict(replay, dto);

    await this.assertSlotAndRegistration(
      tenantId,
      dto.timetable_id,
      dto.registration_id,
    );
    const status = incidentStatusFor(dto.incident_kind);
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const incident = await tx.university_exam_integrity_incidents.create({
          data: {
            tenant_id: tenantId,
            timetable_id: dto.timetable_id,
            registration_id: dto.registration_id,
            incident_kind: dto.incident_kind,
            incident_status: status,
            reason: dto.reason.trim(),
            recorded_by: userId,
            intent_id: dto.intent_id,
          },
        });
        if (dto.evidence_ref) {
          await tx.university_exam_integrity_evidence.create({
            data: {
              tenant_id: tenantId,
              incident_id: incident.id,
              evidence_ref: dto.evidence_ref.trim(),
              custodian: userId,
              recorded_by: userId,
              intent_id: dto.intent_id,
            },
          });
        }
        return incident;
      });
      return projectIncident(created);
    } catch (error) {
      if ((error as { code?: unknown })?.code === 'P2002') {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner) return this.sameOrConflict(winner, dto);
      }
      throw error;
    }
  }

  /** Restricted read: ordinary exam-office roles do not reach this path. */
  async listIncidents(
    context: UniversityAuthorizationContext,
    timetableId: string,
    limit = 25,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    const slot = await this.prisma.university_exam_timetable.findFirst({
      where: { id: timetableId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!slot)
      throw new NotFoundException('Exam timetable slot not found for tenant');
    const rows = await this.prisma.university_exam_integrity_incidents.findMany(
      {
        where: { tenant_id: tenantId, timetable_id: timetableId },
        orderBy: { created_at: 'desc' },
        take: Math.min(Math.max(limit, 1), 100),
      },
    );
    return rows.map(projectIncident);
  }

  private async assertSlotAndRegistration(
    tenantId: string,
    timetableId: string,
    registrationId: string,
  ) {
    const slot = await this.prisma.university_exam_timetable.findFirst({
      where: { id: timetableId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!slot)
      throw new NotFoundException('Exam timetable slot not found for tenant');
    const registration =
      await this.prisma.university_exam_registrations.findFirst({
        where: { id: registrationId, tenant_id: tenantId },
        select: { id: true },
      });
    if (!registration) {
      throw new NotFoundException('Exam registration not found for tenant');
    }
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_integrity_incidents.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private sameOrConflict(
    existing: Parameters<typeof projectIncident>[0],
    dto: RecordIntegrityIncidentDto,
  ) {
    if (
      existing.timetable_id !== dto.timetable_id ||
      existing.registration_id !== dto.registration_id ||
      existing.incident_kind !== dto.incident_kind
    ) {
      throw new ConflictException(
        'intent_id was already used for another integrity incident',
      );
    }
    return projectIncident(existing);
  }
}
