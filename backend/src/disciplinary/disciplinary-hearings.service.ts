import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { toHearingTime } from './disciplinary-time.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { recordHearingOutcome } from './disciplinary-hearing-outcome.helper';
import { completeSanction } from './disciplinary-sanction-complete.helper';
import {
  type DisciplineActor,
  auditDiscipline,
  incidentLeafWhere,
  resolveDisciplineScope,
  findScopedSanctions,
  updateScopedSanction,
} from './disciplinary-sanction-update.helper';
import { createScopedSanction } from './disciplinary-sanction-create.helper';
import { assertPresiderInTenant } from './disciplinary-presider.guard';
import {
  hearingPageWithWitnessGate,
  withholdHearingWitnesses,
  withholdSanctionPage,
} from './disciplinary-witness-disclosure.helper';
import { DISCIPLINE_MANAGE_ROLES as MANAGE } from './disciplinary-access';
import {
  CreateHearingDto,
  CreateSanctionDto,
  UpdateHearingDto,
  UpdateSanctionDto,
} from './dto/disciplinary.dto';

/**
 * Legacy hearings and sanctions. FR-020: every read and write predicates tenant
 * AND the school leaf (the parent incident's student); a foreign school is the
 * same 404. FR-003: a hearing is scheduled `pending` and its decision moves ONLY
 * through the recorded outcome; no client status or finding field is accepted.
 */
@Injectable()
export class DisciplinaryHearingsService {
  constructor(private prisma: PrismaService) {}

  async scheduleHearing(actor: DisciplineActor, dto: CreateHearingDto) {
    const scope = await resolveDisciplineScope(this.prisma, actor, MANAGE);
    const incident = await this.prisma.behavior_incidents.findFirst({
      where: {
        id: dto.incident_id,
        ...incidentLeafWhere(actor.tenantId, scope),
      },
      select: { id: true },
    });
    if (!incident) throw new NotFoundException('Incident not found');
    await assertPresiderInTenant(this.prisma, actor.tenantId, dto.presided_by);
    return this.prisma.$transaction(async (tx) => {
      const hearing = await tx.disciplinary_hearings.create({
        data: {
          tenant_id: actor.tenantId,
          incident_id: incident.id,
          hearing_date: new Date(dto.hearing_date),
          hearing_time: toHearingTime(dto.hearing_time),
          venue: dto.venue,
          panel_members: dto.panel_members,
          presided_by: dto.presided_by,
          decision: 'pending',
        },
      });
      await auditDiscipline(
        tx,
        actor,
        'discipline.hearing.scheduled',
        'disciplinary_hearing',
        hearing.id,
      );
      return hearing;
    });
  }

  async findHearings(
    actor: DisciplineActor,
    filters?: {
      incidentId?: string;
      studentId?: string;
      status?: string;
      upcoming?: boolean;
      page?: number;
      limit?: number;
    },
  ) {
    const scope = await resolveDisciplineScope(this.prisma, actor, MANAGE);
    const parent = incidentLeafWhere(actor.tenantId, scope);
    if (filters?.studentId) parent.student_id = filters.studentId;
    const where: Prisma.disciplinary_hearingsWhereInput = {
      tenant_id: actor.tenantId,
      behavior_incidents: parent,
    };
    if (filters?.incidentId) where.incident_id = filters.incidentId;
    if (filters?.status) where.decision = filters.status;
    if (filters?.upcoming) {
      // hearing_date is @db.Date: start-of-tenant-local-day INCLUDES today.
      where.hearing_date = {
        gte: await startOfTenantLocalDay(this.prisma, actor.tenantId),
      };
      where.decision = 'pending';
    }
    return hearingPageWithWitnessGate(this.prisma, actor, where, filters);
  }

  async updateHearing(
    id: string,
    actor: DisciplineActor,
    dto: UpdateHearingDto,
  ) {
    const scope = await resolveDisciplineScope(this.prisma, actor, MANAGE);
    const hearing = await this.findScopedHearing(id, actor, scope);
    // US-60.4 / FR-006: a finalized hearing's date/panel bind its receipts and
    // finding, so no ordinary edit may move them.
    if (hearing.is_final)
      throw new ConflictException('A finalized hearing cannot change');
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.disciplinary_hearings.updateMany({
        where: { id, tenant_id: actor.tenantId, is_final: { not: true } },
        data: {
          hearing_date: dto.hearing_date
            ? new Date(dto.hearing_date)
            : undefined,
          venue: dto.venue,
          panel_members: dto.panel_members,
          updated_at: new Date(),
        },
      });
      if (count === 0)
        throw new ConflictException('A finalized hearing cannot change');
      await auditDiscipline(
        tx,
        actor,
        'discipline.hearing.updated',
        'disciplinary_hearing',
        id,
      );
      const row = await tx.disciplinary_hearings.findFirst({
        where: { id, tenant_id: actor.tenantId },
      });
      return row && (await withholdHearingWitnesses(tx, actor, [row]))[0];
    });
  }

  async recordHearingOutcome(
    id: string,
    actor: DisciplineActor,
    outcome: { decision: string; notes: string; sanctionRecommended?: string },
  ) {
    const scope = await resolveDisciplineScope(this.prisma, actor, MANAGE);
    await this.findScopedHearing(id, actor, scope);
    return recordHearingOutcome(this.prisma, id, actor.tenantId, outcome);
  }

  createSanction(
    actor: DisciplineActor,
    dto: Omit<CreateSanctionDto, 'approval_reference' | 'approver_user_id'>,
    approval: { approvalReference: string; approverId: string },
  ) {
    return createScopedSanction(this.prisma, actor, dto, approval);
  }

  async findSanctions(
    actor: DisciplineActor,
    filters?: Parameters<typeof findScopedSanctions>[2],
  ) {
    const page = await findScopedSanctions(this.prisma, actor, filters);
    return withholdSanctionPage(this.prisma, actor, page);
  }

  updateSanction(id: string, actor: DisciplineActor, dto: UpdateSanctionDto) {
    return updateScopedSanction(this.prisma, id, actor, dto);
  }

  completeSanction(id: string, actor: DisciplineActor, notes?: string) {
    return completeSanction(this.prisma, id, actor, notes);
  }

  private async findScopedHearing(
    id: string,
    actor: DisciplineActor,
    scope: ActorOrganizationScope,
  ) {
    const hearing = await this.prisma.disciplinary_hearings.findFirst({
      where: {
        id,
        tenant_id: actor.tenantId,
        behavior_incidents: incidentLeafWhere(actor.tenantId, scope),
      },
      select: { id: true, is_final: true },
    });
    if (!hearing) throw new NotFoundException('Hearing not found');
    return hearing;
  }
}
