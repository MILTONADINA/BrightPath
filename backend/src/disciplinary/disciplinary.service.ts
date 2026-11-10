import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DisciplinaryIncidentsService } from './disciplinary-incidents.service';
import { DisciplinaryHearingsService } from './disciplinary-hearings.service';
import { DisciplinaryCounselingService } from './disciplinary-counseling.service';
import { DisciplinaryStatsService } from './disciplinary-stats.service';

@Injectable()
export class DisciplinaryService {
  constructor(
    private incidents: DisciplinaryIncidentsService,
    private hearings: DisciplinaryHearingsService,
    private counseling: DisciplinaryCounselingService,
    private stats: DisciplinaryStatsService,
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
  completeSanction(
    id: string,
    tenantId: string,
    actorId: string,
    notes?: string,
  ) {
    return this.hearings.completeSanction(id, tenantId, actorId, notes);
  }

  // ========== COUNSELING ==========
  createCounselingSession(
    data: Prisma.counseling_sessionsUncheckedCreateInput,
  ) {
    return this.counseling.createCounselingSession(data);
  }
  findCounselingSessions(
    tenantId: string,
    filters?: Parameters<
      DisciplinaryCounselingService['findCounselingSessions']
    >[1],
  ) {
    return this.counseling.findCounselingSessions(tenantId, filters);
  }
  updateCounselingSession(
    id: string,
    tenantId: string,
    data: Prisma.counseling_sessionsUncheckedUpdateInput,
  ) {
    return this.counseling.updateCounselingSession(id, tenantId, data);
  }

  // ========== SUMMARIES ==========
  getStudentBehaviorSummary(studentId: string, tenantId: string) {
    return this.stats.getStudentBehaviorSummary(studentId, tenantId);
  }

  getDisciplinaryStats(tenantId: string, dateRange?: { from: Date; to: Date }) {
    return this.stats.getDisciplinaryStats(tenantId, dateRange);
  }
}
