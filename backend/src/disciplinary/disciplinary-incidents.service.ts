import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { findIncidentPage } from './disciplinary-page.helper';
import {
  DISCIPLINE_MANAGE_ROLES,
  DISCIPLINE_READ_ROLES,
} from './disciplinary-access';
import {
  type DisciplineActor,
  auditDiscipline,
  incidentLeafWhere,
  resolveDisciplineScope,
} from './disciplinary-sanction-update.helper';
import {
  CreateActionDto,
  UpdateActionDto,
  UpdateIncidentDto,
} from './dto/disciplinary.dto';

const STUDENT_SELECT = {
  select: {
    id: true,
    first_name: true,
    last_name: true,
    admission_number: true,
  },
} as const;

/**
 * Legacy incident reads/edits and discipline actions. Intake is POST
 * /disciplinary/allegations (pass-through create and DELETE retired). FR-020:
 * tenant AND school leaf on every query (foreign school = 404). FR-003: no status.
 */
@Injectable()
export class DisciplinaryIncidentsService {
  constructor(private prisma: PrismaService) {}

  async findAllIncidents(
    actor: DisciplineActor,
    filters?: {
      studentId?: string;
      severity?: string;
      status?: string;
      incidentType?: string;
      fromDate?: Date;
      toDate?: Date;
      page?: number;
      limit?: number;
    },
  ) {
    const scope = await this.scope(actor, DISCIPLINE_READ_ROLES);
    const where = incidentLeafWhere(actor.tenantId, scope);
    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.severity) where.severity = filters.severity;
    if (filters?.status) where.status = filters.status;
    if (filters?.incidentType) where.incident_type = filters.incidentType;
    if (filters?.fromDate || filters?.toDate) {
      where.incident_date = {};
      if (filters?.fromDate) where.incident_date.gte = filters.fromDate;
      if (filters?.toDate) where.incident_date.lte = filters.toDate;
    }
    return findIncidentPage(this.prisma, where, filters?.page, filters?.limit);
  }

  async findIncidentById(id: string, actor: DisciplineActor) {
    const scope = await this.scope(actor, DISCIPLINE_READ_ROLES);
    const own = { where: { tenant_id: actor.tenantId }, take: 100 };
    const incident = await this.prisma.behavior_incidents.findFirst({
      where: { id, ...incidentLeafWhere(actor.tenantId, scope) },
      include: {
        students: STUDENT_SELECT,
        discipline_actions: own,
        disciplinary_hearings: own,
        disciplinary_sanctions: own,
      },
    });
    if (!incident) throw new NotFoundException('Incident not found');
    return incident;
  }

  async updateIncident(
    id: string,
    actor: DisciplineActor,
    dto: UpdateIncidentDto,
  ) {
    const scope = await this.scope(actor, DISCIPLINE_MANAGE_ROLES);
    const where = { id, ...incidentLeafWhere(actor.tenantId, scope) };
    const toDate = (v?: string) => (v ? new Date(v) : undefined);
    const data: Prisma.behavior_incidentsUpdateManyMutationInput = {
      incident_type: dto.incident_type,
      description: dto.description,
      severity: dto.severity,
      location: dto.location,
      incident_date: toDate(dto.incident_date),
      witnesses: dto.witnesses,
      parent_notified: dto.parent_notified,
      notification_date: toDate(dto.notification_date),
      updated_at: new Date(),
    };
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.behavior_incidents.updateMany({ where, data });
      if (count === 0) throw new NotFoundException('Incident not found');
      await auditDiscipline(
        tx,
        actor,
        'discipline.incident.updated',
        'behavior_incident',
        id,
      );
      return tx.behavior_incidents.findFirst({
        where: { id, tenant_id: actor.tenantId },
      });
    });
  }

  async createAction(actor: DisciplineActor, dto: CreateActionDto) {
    const scope = await this.scope(actor, DISCIPLINE_READ_ROLES);
    const incident = await this.prisma.behavior_incidents.findFirst({
      where: {
        id: dto.incident_id,
        ...incidentLeafWhere(actor.tenantId, scope),
      },
      select: { id: true },
    });
    if (!incident) throw new NotFoundException('Incident not found');
    return this.prisma.$transaction(async (tx) => {
      const action = await tx.discipline_actions.create({
        data: {
          tenant_id: actor.tenantId,
          incident_id: incident.id,
          assigned_by: actor.actorId,
          action_type: dto.action_type,
          action_date: new Date(dto.action_date),
          duration_days: dto.duration_days,
          description: dto.description,
          notes: dto.notes,
        },
      });
      await auditDiscipline(
        tx,
        actor,
        'discipline.action.created',
        'discipline_action',
        action.id,
      );
      return action;
    });
  }

  async updateAction(id: string, actor: DisciplineActor, dto: UpdateActionDto) {
    const scope = await this.scope(actor, DISCIPLINE_MANAGE_ROLES);
    return this.writeAction(id, actor, scope, 'discipline.action.updated', {
      action_type: dto.action_type,
      description: dto.description,
      notes: dto.notes,
      updated_at: new Date(),
    });
  }

  async completeAction(id: string, actor: DisciplineActor, notes?: string) {
    const scope = await this.scope(actor, DISCIPLINE_READ_ROLES);
    // completion_date is @db.Date: write the tenant-local calendar day.
    const day = await resolveTenantLocalDate(this.prisma, actor.tenantId);
    return this.writeAction(id, actor, scope, 'discipline.action.completed', {
      completed: true,
      completion_date: new Date(day),
      notes,
    });
  }

  private scope(actor: DisciplineActor, roles: readonly string[]) {
    return resolveDisciplineScope(this.prisma, actor, roles);
  }

  private writeAction(
    id: string,
    actor: DisciplineActor,
    scope: ActorOrganizationScope,
    action: string,
    data: Prisma.discipline_actionsUpdateManyMutationInput,
  ) {
    const where: Prisma.discipline_actionsWhereInput = {
      id,
      tenant_id: actor.tenantId,
      behavior_incidents: incidentLeafWhere(actor.tenantId, scope),
    };
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.discipline_actions.updateMany({ where, data });
      if (count === 0) throw new NotFoundException('Action not found');
      await auditDiscipline(tx, actor, action, 'discipline_action', id);
      return tx.discipline_actions.findFirst({
        where: { id, tenant_id: actor.tenantId },
      });
    });
  }
}
