import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class DisciplinaryIncidentsService {
  constructor(private prisma: PrismaService) {}

  async createIncident(data: Prisma.behavior_incidentsUncheckedCreateInput) {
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
    const where: Prisma.behavior_incidentsWhereInput = { tenant_id: tenantId };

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
      where: { id, tenant_id: tenantId },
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
    return this.prisma.behavior_incidents.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async createAction(data: Prisma.discipline_actionsUncheckedCreateInput) {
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
    return this.prisma.discipline_actions.update({
      where: { id },
      data: { completed: true, completion_date: new Date(), notes },
    });
  }
}
