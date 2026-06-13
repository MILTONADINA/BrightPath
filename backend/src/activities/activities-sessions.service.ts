import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class ActivitiesSessionsService {
  constructor(private prisma: PrismaService) {}

  async createSession(data: Prisma.activity_sessionsUncheckedCreateInput) {
    // Tenant guard: activity_id arrives from the URL path param and Prisma
    // bypasses RLS, so the FK only needs the activity to exist in SOME tenant.
    // Without this check a tenant-A caller could POST a session against a
    // tenant-B activityId — the row would be stamped tenant_id=A but reference
    // a foreign activity, corrupting data and later leaking tenant-B activity
    // details through findSessions' include:{ extra_curricular_activities:true }
    // join. Confirm the activity belongs to the caller's tenant (404 on miss)
    // before the create, mirroring the sibling enrollStudent FK guard.
    const activity = await this.prisma.extra_curricular_activities.findFirst({
      where: {
        id: data.activity_id,
        tenant_id: data.tenant_id,
      },
      select: { id: true },
    });
    if (!activity) throw new NotFoundException('Activity not found');

    return this.prisma.activity_sessions.create({ data });
  }

  async findSessions(
    tenantId: string,
    filters?: {
      activityId?: string;
      fromDate?: Date;
      toDate?: Date;
      upcoming?: boolean;
    },
  ) {
    const where: Prisma.activity_sessionsWhereInput = { tenant_id: tenantId };

    if (filters?.activityId) where.activity_id = filters.activityId;
    if (filters?.upcoming) {
      where.session_date = { gte: new Date() };
    }
    if (filters?.fromDate || filters?.toDate) {
      where.session_date = {};
      if (filters?.fromDate) where.session_date.gte = filters.fromDate;
      if (filters?.toDate) where.session_date.lte = filters.toDate;
    }

    return this.prisma.activity_sessions.findMany({
      where,
      include: { extra_curricular_activities: true },
      orderBy: { session_date: 'asc' },
      take: 100,
    });
  }

  async updateSession(
    id: string,
    tenantId: string,
    data: Prisma.activity_sessionsUncheckedUpdateInput,
  ) {
    const session = await this.prisma.activity_sessions.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!session) throw new NotFoundException('Session not found');
    return this.prisma.activity_sessions.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async cancelSession(id: string, tenantId: string, reason: string) {
    const session = await this.prisma.activity_sessions.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!session) throw new NotFoundException('Session not found');
    return this.prisma.activity_sessions.update({
      where: { id },
      data: { outcome: `CANCELLED: ${reason}` },
    });
  }

  async recordSessionAttendance(
    sessionId: string,
    tenantId: string,
    attendees: { studentId: string; present: boolean }[],
  ) {
    const session = await this.prisma.activity_sessions.findFirst({
      where: { id: sessionId, tenant_id: tenantId },
    });

    if (!session) throw new NotFoundException('Session not found');

    const presentCount = attendees.filter((a) => a.present).length;
    const totalCount = attendees.length;

    return this.prisma.activity_sessions.update({
      where: { id: sessionId },
      data: {
        attendance_taken: true,
        outcome: `Attendance: ${presentCount}/${totalCount} present`,
      },
    });
  }
}
