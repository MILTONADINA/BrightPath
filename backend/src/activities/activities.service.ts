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
    filters:
      { category?: string; status?: string; search?: string } | undefined,
    page = 1,
    limit = 25,
    actorUserId: string,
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
    actorUserId: string,
    data: Prisma.extra_curricular_activitiesUncheckedUpdateInput,
  ) {
    return this.coreService.updateActivity(id, tenantId, actorUserId, data);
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
    filters: ParticipationListFilters | undefined,
    actorUserId: string,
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
  createSession(data: SessionCreateInput, actorUserId: string) {
    return this.sessionsService.createSession(data, actorUserId);
  }

  findSessions(
    tenantId: string,
    actorUserId: string,
    filters?: {
      activityId?: string;
      fromDate?: Date;
      toDate?: Date;
      upcoming?: boolean;
      page?: number;
      limit?: number;
    },
  ) {
    return this.sessionsService.findSessions(tenantId, actorUserId, filters);
  }

  updateSession(
    id: string,
    tenantId: string,
    actorUserId: string,
    data: SessionUpdateInput,
  ) {
    return this.sessionsService.updateSession(id, tenantId, actorUserId, data);
  }

  cancelSession(
    id: string,
    tenantId: string,
    actorUserId: string,
    reason: string,
  ) {
    return this.sessionsService.cancelSession(
      id,
      tenantId,
      actorUserId,
      reason,
    );
  }

  recordSessionAttendance(
    sessionId: string,
    tenantId: string,
    actorUserId: string,
    attendees: { studentId: string; present: boolean }[],
  ) {
    return this.sessionsService.recordSessionAttendance(
      sessionId,
      tenantId,
      actorUserId,
      attendees,
    );
  }
}
