import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class DisciplinaryHearingsService {
  constructor(private prisma: PrismaService) {}

  // ========== HEARINGS ==========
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
    if (filters?.upcoming) {
      where.hearing_date = { gte: new Date() };
      where.decision = 'pending';
    }

    return this.prisma.disciplinary_hearings.findMany({
      where,
      include: {
        behavior_incidents: {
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
        },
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
    outcome: { decision: string; notes: string; sanctionRecommended?: string },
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
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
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
      data: { status: 'completed', end_date: new Date(), notes },
    });
  }

  // ========== COUNSELING ==========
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
}
