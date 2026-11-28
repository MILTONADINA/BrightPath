import { Injectable } from '@nestjs/common';
import { DisciplinaryIncidentsService } from './disciplinary-incidents.service';
import { DisciplinaryHearingsService } from './disciplinary-hearings.service';
import { DisciplinaryCounselingService } from './disciplinary-counseling.service';
import { DisciplinaryStatsService } from './disciplinary-stats.service';
import type { DisciplineActor } from './disciplinary-sanction-update.helper';
import type { CounselingCaller } from './disciplinary-counseling-request.helper';
import {
  CreateActionDto,
  CreateCounselingSessionDto,
  CreateHearingDto,
  CreateSanctionDto,
  UpdateActionDto,
  UpdateCounselingSessionDto,
  UpdateHearingDto,
  UpdateIncidentDto,
  UpdateSanctionDto,
} from './dto/disciplinary.dto';

/**
 * Facade over the legacy discipline services. FR-020: every operation takes the
 * server-derived actor (tenant + principal) and a validated DTO, never a Prisma
 * pass-through input, so the client can set neither tenant_id, status nor a
 * finding field; each service predicates tenant AND the school leaf. The
 * pass-through incident create and DELETE /disciplinary/incidents/:id are
 * retired (intake is POST /disciplinary/allegations).
 */
@Injectable()
export class DisciplinaryService {
  constructor(
    private incidents: DisciplinaryIncidentsService,
    private hearings: DisciplinaryHearingsService,
    private counseling: DisciplinaryCounselingService,
    private stats: DisciplinaryStatsService,
  ) {}

  // ========== INCIDENTS ==========
  findAllIncidents(
    actor: DisciplineActor,
    filters?: Parameters<DisciplinaryIncidentsService['findAllIncidents']>[1],
  ) {
    return this.incidents.findAllIncidents(actor, filters);
  }
  findIncidentById(id: string, actor: DisciplineActor) {
    return this.incidents.findIncidentById(id, actor);
  }
  updateIncident(id: string, actor: DisciplineActor, dto: UpdateIncidentDto) {
    return this.incidents.updateIncident(id, actor, dto);
  }

  // ========== ACTIONS ==========
  createAction(actor: DisciplineActor, dto: CreateActionDto) {
    return this.incidents.createAction(actor, dto);
  }
  updateAction(id: string, actor: DisciplineActor, dto: UpdateActionDto) {
    return this.incidents.updateAction(id, actor, dto);
  }
  completeAction(id: string, actor: DisciplineActor, notes?: string) {
    return this.incidents.completeAction(id, actor, notes);
  }

  // ========== HEARINGS ==========
  scheduleHearing(actor: DisciplineActor, dto: CreateHearingDto) {
    return this.hearings.scheduleHearing(actor, dto);
  }
  findHearings(
    actor: DisciplineActor,
    filters?: Parameters<DisciplinaryHearingsService['findHearings']>[1],
  ) {
    return this.hearings.findHearings(actor, filters);
  }
  updateHearing(id: string, actor: DisciplineActor, dto: UpdateHearingDto) {
    return this.hearings.updateHearing(id, actor, dto);
  }
  recordHearingOutcome(
    id: string,
    actor: DisciplineActor,
    outcome: Parameters<DisciplinaryHearingsService['recordHearingOutcome']>[2],
  ) {
    return this.hearings.recordHearingOutcome(id, actor, outcome);
  }

  // ========== SANCTIONS ==========
  createSanction(
    actor: DisciplineActor,
    dto: Omit<CreateSanctionDto, 'approval_reference' | 'approver_user_id'>,
    approval: { approvalReference: string; approverId: string },
  ) {
    return this.hearings.createSanction(actor, dto, approval);
  }
  findSanctions(
    actor: DisciplineActor,
    filters?: Parameters<DisciplinaryHearingsService['findSanctions']>[1],
  ) {
    return this.hearings.findSanctions(actor, filters);
  }
  updateSanction(id: string, actor: DisciplineActor, dto: UpdateSanctionDto) {
    return this.hearings.updateSanction(id, actor, dto);
  }
  completeSanction(id: string, actor: DisciplineActor, notes?: string) {
    return this.hearings.completeSanction(id, actor, notes);
  }

  // ========== COUNSELING ==========
  // Feature 10 FR-007: the caller's scope is the counseling-capability school
  // scope CounselingCapabilityGuard set, never a role-derived one.
  createCounselingSession(
    { actor, scope }: CounselingCaller,
    dto: CreateCounselingSessionDto,
  ) {
    return this.counseling.createCounselingSession(actor, scope, dto);
  }
  findCounselingSessions(
    { actor, scope }: CounselingCaller,
    filters?: Parameters<
      DisciplinaryCounselingService['findCounselingSessions']
    >[2],
  ) {
    return this.counseling.findCounselingSessions(actor, scope, filters);
  }
  updateCounselingSession(
    id: string,
    { actor, scope }: CounselingCaller,
    dto: UpdateCounselingSessionDto,
  ) {
    return this.counseling.updateCounselingSession(id, actor, scope, dto);
  }

  // ========== SUMMARIES ==========
  getStudentBehaviorSummary(
    studentId: string,
    { actor, scope }: CounselingCaller,
  ) {
    return this.stats.getStudentBehaviorSummary(studentId, actor, scope);
  }
  getDisciplinaryStats(
    actor: DisciplineActor,
    dateRange?: { from: Date; to: Date },
  ) {
    return this.stats.getDisciplinaryStats(actor, dateRange);
  }
}
