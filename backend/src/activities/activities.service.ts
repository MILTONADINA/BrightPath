import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ActivitiesCoreService } from './activities-core.service';
import { ActivitiesParticipationService } from './activities-participation.service';
import { ActivitiesSessionsService } from './activities-sessions.service';

@Injectable()
export class ActivitiesService {
  constructor(
    private readonly coreService: ActivitiesCoreService,
    private readonly participationService: ActivitiesParticipationService,
    private readonly sessionsService: ActivitiesSessionsService,
  ) {}

  // ── Activities ───────────────────────────────────────────────────────
  createActivity(data: Prisma.extra_curricular_activitiesUncheckedCreateInput) {
    return this.coreService.createActivity(data);
  }

  findAllActivities(
    tenantId: string,
    filters?: { category?: string; status?: string; search?: string },
    page = 1,
    limit = 25,
  ) {
    return this.coreService.findAllActivities(tenantId, filters, page, limit);
  }

  findActivityById(id: string, tenantId: string) {
    return this.coreService.findActivityById(id, tenantId);
  }

  updateActivity(
    id: string,
    tenantId: string,
    data: Prisma.extra_curricular_activitiesUncheckedUpdateInput,
  ) {
    return this.coreService.updateActivity(id, tenantId, data);
  }

  deleteActivity(id: string, tenantId: string) {
    return this.coreService.deleteActivity(id, tenantId);
  }

  getActivitiesStats(tenantId: string) {
    return this.coreService.getActivitiesStats(tenantId);
  }

  // ── Participation ────────────────────────────────────────────────────
  enrollStudent(data: {
    studentId: string;
    activityId: string;
    role?: string;
    tenantId: string;
    academicYearId?: string;
  }) {
    return this.participationService.enrollStudent(data);
  }

  unenrollStudent(participationId: string, tenantId: string) {
    return this.participationService.unenrollStudent(participationId, tenantId);
  }

  updateParticipation(
    id: string,
    tenantId: string,
    data: Prisma.activity_participationUncheckedUpdateInput,
  ) {
    return this.participationService.updateParticipation(id, tenantId, data);
  }

  findParticipation(
    tenantId: string,
    filters?: { activityId?: string; studentId?: string; status?: string },
  ) {
    return this.participationService.findParticipation(tenantId, filters);
  }

  getStudentActivities(studentId: string, tenantId: string) {
    return this.participationService.getStudentActivities(studentId, tenantId);
  }

  // ── Sessions ─────────────────────────────────────────────────────────
  createSession(data: Prisma.activity_sessionsUncheckedCreateInput) {
    return this.sessionsService.createSession(data);
  }

  findSessions(
    tenantId: string,
    filters?: {
      activityId?: string;
      fromDate?: Date;
      toDate?: Date;
      upcoming?: boolean;
    },
  ) {
    return this.sessionsService.findSessions(tenantId, filters);
  }

  updateSession(
    id: string,
    tenantId: string,
    data: Prisma.activity_sessionsUncheckedUpdateInput,
  ) {
    return this.sessionsService.updateSession(id, tenantId, data);
  }

  cancelSession(id: string, tenantId: string, reason: string) {
    return this.sessionsService.cancelSession(id, tenantId, reason);
  }

  recordSessionAttendance(
    sessionId: string,
    tenantId: string,
    attendees: { studentId: string; present: boolean }[],
  ) {
    return this.sessionsService.recordSessionAttendance(
      sessionId,
      tenantId,
      attendees,
    );
  }
}
