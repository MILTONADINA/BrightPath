import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertStudentInTenant } from '../counseling/counseling.helpers';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

@Injectable()
export class DisciplinaryIncidentsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Assert the incident exists, is live (not soft-deleted) and belongs to the
   * caller's tenant before referencing it from a child row (discipline_action).
   * Yields a uniform 404 for missing, soft-deleted and foreign ids so there is
   * no cross-tenant existence oracle.
   */
  private async assertIncidentInTenant(id: string, tenantId: string) {
    const found = await this.prisma.behavior_incidents.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Incident not found');
  }

  async createIncident(data: Prisma.behavior_incidentsUncheckedCreateInput) {
    // R6-31: the body student_id is never trusted — confirm it belongs to the
    // caller's tenant (the FK alone would accept a cross-tenant student id),
    // otherwise a teacher could pollute another tenant's referential data.
    await assertStudentInTenant(this.prisma, data.tenant_id, data.student_id);
    return this.prisma.behavior_incidents.create({
      data,
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
      },
    });
  }

  async findAllIncidents(
    tenantId: string,
    filters?: {
      studentId?: string;
      severity?: string;
      status?: string;
      incidentType?: string;
      fromDate?: Date;
      toDate?: Date;
    },
  ) {
    const where: Prisma.behavior_incidentsWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
    };

    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.severity) where.severity = filters.severity;
    if (filters?.status) where.status = filters.status;
    if (filters?.incidentType) where.incident_type = filters.incidentType;
    if (filters?.fromDate || filters?.toDate) {
      where.incident_date = {};
      if (filters?.fromDate) where.incident_date.gte = filters.fromDate;
      if (filters?.toDate) where.incident_date.lte = filters.toDate;
    }

    return this.prisma.behavior_incidents.findMany({
      where,
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        discipline_actions: true,
      },
      orderBy: { incident_date: 'desc' },
      take: 100,
    });
  }

  async findIncidentById(id: string, tenantId: string) {
    const incident = await this.prisma.behavior_incidents.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        discipline_actions: true,
        disciplinary_hearings: true,
        disciplinary_sanctions: true,
      },
    });
    if (!incident) throw new NotFoundException('Incident not found');
    return incident;
  }

  async updateIncident(
    id: string,
    tenantId: string,
    data: Prisma.behavior_incidentsUncheckedUpdateInput,
  ) {
    await this.findIncidentById(id, tenantId);
    return this.prisma.behavior_incidents.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteIncident(id: string, tenantId: string) {
    await this.findIncidentById(id, tenantId);
    // R6-04: a behavior incident is a sensitive academic/legal record and its
    // hearings/sanctions/discipline_actions FK with onDelete: Cascade. A hard
    // delete would irreversibly wipe the whole disciplinary audit trail, so
    // soft-delete instead (deleted_at) — children are preserved and reads
    // filter deleted_at: null. The updateMany is conditioned on deleted_at:null
    // so a concurrent double-delete is a no-op rather than re-stamping.
    return this.prisma.behavior_incidents.updateMany({
      where: { id, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: new Date() },
    });
  }

  async createAction(data: Prisma.discipline_actionsUncheckedCreateInput) {
    // R6-31: validate the body incident_id belongs to the caller's tenant (and
    // is live) before creating the child action — otherwise a teacher could
    // attach a discipline_action to another tenant's incident.
    await this.assertIncidentInTenant(data.incident_id, data.tenant_id);
    return this.prisma.discipline_actions.create({ data });
  }

  async updateAction(
    id: string,
    tenantId: string,
    data: Prisma.discipline_actionsUncheckedUpdateInput,
  ) {
    const action = await this.prisma.discipline_actions.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!action) throw new NotFoundException('Action not found');
    return this.prisma.discipline_actions.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async completeAction(id: string, tenantId: string, notes?: string) {
    const action = await this.prisma.discipline_actions.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!action) throw new NotFoundException('Action not found');
    // completion_date is @db.Date: write the tenant-local calendar day (UTC-midnight).
    const completionDate = new Date(
      await resolveTenantLocalDate(this.prisma, tenantId),
    );
    return this.prisma.discipline_actions.update({
      where: { id },
      data: { completed: true, completion_date: completionDate, notes },
    });
  }
}
