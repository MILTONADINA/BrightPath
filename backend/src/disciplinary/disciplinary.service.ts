import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class DisciplinaryService {
  constructor(private prisma: PrismaService) {}

  // ========== BEHAVIOR INCIDENTS ==========
  async createIncident(data: Prisma.behavior_incidentsUncheckedCreateInput) {
    return this.prisma.behavior_incidents.create({
      data,
      include: { students: { select: { id: true, first_name: true, last_name: true, admission_number: true } } },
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
        students: { select: { id: true, first_name: true, last_name: true, admission_number: true } },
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
        students: { select: { id: true, first_name: true, last_name: true, admission_number: true } },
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
    return this.prisma.behavior_incidents.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // ========== DISCIPLINE ACTIONS ==========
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
      data: {
        completed: true,
        completion_date: new Date(),
        notes: notes,
      },
    });
  }

  // ========== DISCIPLINARY HEARINGS ==========
  async scheduleHearing(
    data: Prisma.disciplinary_hearingsUncheckedCreateInput,
  ) {
    return this.prisma.disciplinary_hearings.create({ data });
  }

  async findHearings(
    tenantId: string,
    filters?: {
      incidentId?: string;
      studentId?: string;
      status?: string;
      upcoming?: boolean;
    },
  ) {
    const where: Prisma.disciplinary_hearingsWhereInput = {
      tenant_id: tenantId,
    };

    if (filters?.incidentId) where.incident_id = filters.incidentId;
    // Note: disciplinary_hearings doesn't have student_id directly, so commenting out
    // if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.upcoming) {
      where.hearing_date = { gte: new Date() };
      where.decision = 'pending'; // Use decision field instead of status
    }

    return this.prisma.disciplinary_hearings.findMany({
      where,
      include: {
        behavior_incidents: { include: { students: { select: { id: true, first_name: true, last_name: true, admission_number: true } } } },
      },
      orderBy: { hearing_date: 'asc' },
      take: 100,
    });
  }

  async updateHearing(
    id: string,
    tenantId: string,
    data: Prisma.disciplinary_hearingsUncheckedUpdateInput,
  ) {
    const hearing = await this.prisma.disciplinary_hearings.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!hearing) throw new NotFoundException('Hearing not found');
    return this.prisma.disciplinary_hearings.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async recordHearingOutcome(
    id: string,
    tenantId: string,
    outcome: {
      decision: string;
      notes: string;
      sanctionRecommended?: string;
    },
  ) {
    const hearing = await this.prisma.disciplinary_hearings.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!hearing) throw new NotFoundException('Hearing not found');

    return this.prisma.disciplinary_hearings.update({
      where: { id },
      data: {
        decision: outcome.decision,
        decision_rationale: outcome.notes,
        updated_at: new Date(),
      },
    });
  }

  // ========== SANCTIONS ==========
  async createSanction(
    data: Prisma.disciplinary_sanctionsUncheckedCreateInput,
  ) {
    return this.prisma.disciplinary_sanctions.create({ data });
  }

  async findSanctions(
    tenantId: string,
    filters?: {
      studentId?: string;
      incidentId?: string;
      type?: string;
      status?: string;
      active?: boolean;
    },
  ) {
    const where: Prisma.disciplinary_sanctionsWhereInput = {
      tenant_id: tenantId,
    };

    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.incidentId) where.incident_id = filters.incidentId;
    if (filters?.type) where.sanction_type = filters.type;
    if (filters?.status) where.status = filters.status;
    if (filters?.active) {
      where.status = 'active';
      where.OR = [{ end_date: null }, { end_date: { gte: new Date() } }];
    }

    return this.prisma.disciplinary_sanctions.findMany({
      where,
      include: {
        students: { select: { id: true, first_name: true, last_name: true, admission_number: true } },
        behavior_incidents: true,
      },
      orderBy: { start_date: 'desc' },
      take: 100,
    });
  }

  async updateSanction(
    id: string,
    tenantId: string,
    data: Prisma.disciplinary_sanctionsUncheckedUpdateInput,
  ) {
    const sanction = await this.prisma.disciplinary_sanctions.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!sanction) throw new NotFoundException('Sanction not found');
    return this.prisma.disciplinary_sanctions.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async completeSanction(id: string, tenantId: string, notes?: string) {
    const sanction = await this.prisma.disciplinary_sanctions.findFirst({
      where: { id, tenant_id: tenantId },
    });

    if (!sanction) throw new NotFoundException('Sanction not found');

    return this.prisma.disciplinary_sanctions.update({
      where: { id },
      data: {
        status: 'completed',
        end_date: new Date(),
        notes: notes,
      },
    });
  }

  // ========== COUNSELING SESSIONS ==========
  async createCounselingSession(
    data: Prisma.counseling_sessionsUncheckedCreateInput,
  ) {
    return this.prisma.counseling_sessions.create({ data });
  }

  async findCounselingSessions(
    tenantId: string,
    filters?: {
      studentId?: string;
      counselorId?: string;
      type?: string;
      fromDate?: Date;
      toDate?: Date;
    },
  ) {
    const where: Prisma.counseling_sessionsWhereInput = { tenant_id: tenantId };

    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.counselorId) where.counselor_id = filters.counselorId;
    if (filters?.type) where.session_type = filters.type;
    if (filters?.fromDate || filters?.toDate) {
      where.session_date = {};
      if (filters?.fromDate) where.session_date.gte = filters.fromDate;
      if (filters?.toDate) where.session_date.lte = filters.toDate;
    }

    return this.prisma.counseling_sessions.findMany({
      where,
      include: { students: { select: { id: true, first_name: true, last_name: true, admission_number: true } } },
      orderBy: { session_date: 'desc' },
      take: 100,
    });
  }

  async updateCounselingSession(
    id: string,
    tenantId: string,
    data: Prisma.counseling_sessionsUncheckedUpdateInput,
  ) {
    const session = await this.prisma.counseling_sessions.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!session) throw new NotFoundException('Counseling session not found');
    return this.prisma.counseling_sessions.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  // ========== STUDENT BEHAVIOR SUMMARY ==========
  async getStudentBehaviorSummary(studentId: string, tenantId: string) {
    const [incidents, activeSanctions, counselingSessions] = await Promise.all([
      this.prisma.behavior_incidents.findMany({
        where: { student_id: studentId, tenant_id: tenantId },
        orderBy: { incident_date: 'desc' },
        take: 10,
      }),
      this.prisma.disciplinary_sanctions.findMany({
        where: {
          student_id: studentId,
          tenant_id: tenantId,
          status: 'active',
        },
        take: 100,
      }),
      this.prisma.counseling_sessions.count({
        where: { student_id: studentId, tenant_id: tenantId },
      }),
    ]);

    // Calculate behavior stats by incident type (not category)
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

  // ========== SCHOOL-WIDE STATS ==========
  async getDisciplinaryStats(
    tenantId: string,
    dateRange?: { from: Date; to: Date },
  ) {
    const dateFilter = dateRange
      ? {
          incident_date: { gte: dateRange.from, lte: dateRange.to },
        }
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
        include: { students: { select: { id: true, first_name: true, last_name: true, admission_number: true } } },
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
