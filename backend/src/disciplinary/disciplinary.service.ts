import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { DisciplinaryIncidentsService } from './disciplinary-incidents.service';
import { DisciplinaryHearingsService } from './disciplinary-hearings.service';

@Injectable()
export class DisciplinaryService {
  constructor(
    private prisma: PrismaService,
    private incidents: DisciplinaryIncidentsService,
    private hearings: DisciplinaryHearingsService,
  ) {}

  // ========== INCIDENTS ==========
  createIncident(data: Prisma.behavior_incidentsUncheckedCreateInput) {
    return this.incidents.createIncident(data);
  }
  findAllIncidents(
    tenantId: string,
    filters?: Parameters<DisciplinaryIncidentsService['findAllIncidents']>[1],
  ) {
    return this.incidents.findAllIncidents(tenantId, filters);
  }
  findIncidentById(id: string, tenantId: string) {
    return this.incidents.findIncidentById(id, tenantId);
  }
  updateIncident(
    id: string,
    tenantId: string,
    data: Prisma.behavior_incidentsUncheckedUpdateInput,
  ) {
    return this.incidents.updateIncident(id, tenantId, data);
  }
  deleteIncident(id: string, tenantId: string) {
    return this.incidents.deleteIncident(id, tenantId);
  }

  // ========== ACTIONS ==========
  createAction(data: Prisma.discipline_actionsUncheckedCreateInput) {
    return this.incidents.createAction(data);
  }
  updateAction(
    id: string,
    tenantId: string,
    data: Prisma.discipline_actionsUncheckedUpdateInput,
  ) {
    return this.incidents.updateAction(id, tenantId, data);
  }
  completeAction(id: string, tenantId: string, notes?: string) {
    return this.incidents.completeAction(id, tenantId, notes);
  }

  // ========== HEARINGS ==========
  scheduleHearing(data: Prisma.disciplinary_hearingsUncheckedCreateInput) {
    return this.hearings.scheduleHearing(data);
  }
  findHearings(
    tenantId: string,
    filters?: Parameters<DisciplinaryHearingsService['findHearings']>[1],
  ) {
    return this.hearings.findHearings(tenantId, filters);
  }
  updateHearing(
    id: string,
    tenantId: string,
    data: Prisma.disciplinary_hearingsUncheckedUpdateInput,
  ) {
    return this.hearings.updateHearing(id, tenantId, data);
  }
  recordHearingOutcome(
    id: string,
    tenantId: string,
    outcome: Parameters<DisciplinaryHearingsService['recordHearingOutcome']>[2],
  ) {
    return this.hearings.recordHearingOutcome(id, tenantId, outcome);
  }

  // ========== SANCTIONS ==========
  createSanction(data: Prisma.disciplinary_sanctionsUncheckedCreateInput) {
    return this.hearings.createSanction(data);
  }
  findSanctions(
    tenantId: string,
    filters?: Parameters<DisciplinaryHearingsService['findSanctions']>[1],
  ) {
    return this.hearings.findSanctions(tenantId, filters);
  }
  updateSanction(
    id: string,
    tenantId: string,
    data: Prisma.disciplinary_sanctionsUncheckedUpdateInput,
  ) {
    return this.hearings.updateSanction(id, tenantId, data);
  }
  completeSanction(id: string, tenantId: string, notes?: string) {
    return this.hearings.completeSanction(id, tenantId, notes);
  }

  // ========== COUNSELING ==========
  createCounselingSession(
    data: Prisma.counseling_sessionsUncheckedCreateInput,
  ) {
    return this.hearings.createCounselingSession(data);
  }
  findCounselingSessions(
    tenantId: string,
    filters?: Parameters<
      DisciplinaryHearingsService['findCounselingSessions']
    >[1],
  ) {
    return this.hearings.findCounselingSessions(tenantId, filters);
  }
  updateCounselingSession(
    id: string,
    tenantId: string,
    data: Prisma.counseling_sessionsUncheckedUpdateInput,
  ) {
    return this.hearings.updateCounselingSession(id, tenantId, data);
  }

  // ========== SUMMARIES ==========
  async getStudentBehaviorSummary(studentId: string, tenantId: string) {
    const [incidents, activeSanctions, counselingSessions] = await Promise.all([
      this.prisma.behavior_incidents.findMany({
        where: { student_id: studentId, tenant_id: tenantId },
        orderBy: { incident_date: 'desc' },
        take: 10,
      }),
      this.prisma.disciplinary_sanctions.findMany({
        where: { student_id: studentId, tenant_id: tenantId, status: 'active' },
        take: 100,
      }),
      this.prisma.counseling_sessions.count({
        where: { student_id: studentId, tenant_id: tenantId },
      }),
    ]);

    const incidentsByType = await this.prisma.behavior_incidents.groupBy({
      by: ['incident_type'],
      where: { student_id: studentId, tenant_id: tenantId },
      _count: true,
    });
    const incidentsBySeverity = await this.prisma.behavior_incidents.groupBy({
      by: ['severity'],
      where: { student_id: studentId, tenant_id: tenantId },
      _count: true,
    });

    return {
      recentIncidents: incidents,
      activeSanctions,
      totalCounselingSessions: counselingSessions,
      incidentsByType,
      incidentsBySeverity,
      totalIncidents: incidents.length,
    };
  }

  async getDisciplinaryStats(
    tenantId: string,
    dateRange?: { from: Date; to: Date },
  ) {
    const dateFilter = dateRange
      ? { incident_date: { gte: dateRange.from, lte: dateRange.to } }
      : {};

    const [
      totalIncidents,
      incidentsBySeverity,
      incidentsByType,
      activeSanctions,
      pendingHearings,
      recentIncidents,
    ] = await Promise.all([
      this.prisma.behavior_incidents.count({
        where: { tenant_id: tenantId, ...dateFilter },
      }),
      this.prisma.behavior_incidents.groupBy({
        by: ['severity'],
        where: { tenant_id: tenantId, ...dateFilter },
        _count: true,
      }),
      this.prisma.behavior_incidents.groupBy({
        by: ['incident_type'],
        where: { tenant_id: tenantId, ...dateFilter },
        _count: true,
      }),
      this.prisma.disciplinary_sanctions.count({
        where: { tenant_id: tenantId, status: 'active' },
      }),
      this.prisma.disciplinary_hearings.count({
        where: {
          tenant_id: tenantId,
          decision: 'pending',
          hearing_date: { gte: new Date() },
        },
      }),
      this.prisma.behavior_incidents.findMany({
        where: { tenant_id: tenantId },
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
        orderBy: { incident_date: 'desc' },
        take: 5,
      }),
    ]);

    return {
      totalIncidents,
      incidentsBySeverity,
      incidentsByType,
      activeSanctions,
      pendingHearings,
      recentIncidents,
    };
  }
}
