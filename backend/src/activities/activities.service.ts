import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ActivitiesCoreService,
  ActivityCreateInput,
} from './activities-core.service';
import { ActivitiesParticipationService } from './activities-participation.service';
import type { ParticipationListFilters } from './activities-participation-page.helper';
import {
  ActivitiesSessionsService,
  SessionCreateInput,
  SessionUpdateInput,
} from './activities-sessions.service';

@Injectable()
export class ActivitiesService {
  constructor(
    private readonly coreService: ActivitiesCoreService,
    private readonly participationService: ActivitiesParticipationService,
    private readonly sessionsService: ActivitiesSessionsService,
  ) {}

  // ── Activities ───────────────────────────────────────────────────────
  createActivity(data: ActivityCreateInput) {
    return this.coreService.createActivity(data);
  }

  findAllActivities(
    tenantId: string,
    filters?: { category?: string; status?: string; search?: string },
    page = 1,
    limit = 25,
    actorUserId = '',
  ) {
    return this.coreService.findAllActivities(
      tenantId,
      filters,
      page,
      limit,
      actorUserId,
    );
  }

  findActivityById(id: string, tenantId: string, actorUserId: string) {
    return this.coreService.findActivityById(id, tenantId, actorUserId);
  }

  updateActivity(
    id: string,
    tenantId: string,
    data: Prisma.extra_curricular_activitiesUncheckedUpdateInput,
    actorUserId: string,
  ) {
    return this.coreService.updateActivity(id, tenantId, data, actorUserId);
  }

  deleteActivity(id: string, tenantId: string, actorUserId: string) {
    return this.coreService.deleteActivity(id, tenantId, actorUserId);
  }

  getActivitiesStats(tenantId: string, actorUserId: string) {
    return this.coreService.getActivitiesStats(tenantId, actorUserId);
  }

  // ── Participation ────────────────────────────────────────────────────
  enrollStudent(data: {
    studentId: string;
    activityId: string;
    role?: string;
    tenantId: string;
    academicYearId?: string;
    actorUserId: string;
  }) {
    return this.participationService.enrollStudent(data);
  }

  unenrollStudent(
    participationId: string,
    tenantId: string,
    actorUserId: string,
  ) {
    return this.participationService.unenrollStudent(
      participationId,
      tenantId,
      actorUserId,
    );
  }

  updateParticipation(
    id: string,
    tenantId: string,
    data: Prisma.activity_participationUncheckedUpdateInput,
    actorUserId: string,
  ) {
    return this.participationService.updateParticipation(
      id,
      tenantId,
      data,
      actorUserId,
    );
  }

  findParticipation(
    tenantId: string,
    filters?: ParticipationListFilters,
    actorUserId = '',
  ) {
    return this.participationService.findParticipation(
      tenantId,
      filters,
      actorUserId,
    );
  }

  getStudentActivities(
    studentId: string,
    tenantId: string,
    actorUserId: string,
  ) {
    return this.participationService.getStudentActivities(
      studentId,
      tenantId,
      actorUserId,
    );
  }

  // ── Sessions ─────────────────────────────────────────────────────────
  createSession(data: SessionCreateInput) {
    return this.sessionsService.createSession(data);
  }

  findSessions(
    tenantId: string,
    filters:
      | {
          activityId?: string;
          fromDate?: Date;
          toDate?: Date;
          upcoming?: boolean;
          limit?: number;
          after?: string;
        }
      | undefined,
    actorUserId: string,
  ) {
    return this.sessionsService.findSessions(tenantId, filters, actorUserId);
  }

  updateSession(
    id: string,
    tenantId: string,
    data: SessionUpdateInput,
    actorUserId: string,
  ) {
    return this.sessionsService.updateSession(id, tenantId, data, actorUserId);
  }

  cancelSession(
    id: string,
    tenantId: string,
    reason: string,
    actorUserId: string,
  ) {
    return this.sessionsService.cancelSession(
      id,
      tenantId,
      reason,
      actorUserId,
    );
  }

  recordSessionAttendance(
    sessionId: string,
    tenantId: string,
    attendees: { studentId: string; present: boolean }[],
    actorUserId: string,
  ) {
    return this.sessionsService.recordSessionAttendance(
      sessionId,
      tenantId,
      attendees,
      actorUserId,
    );
  }
}
