import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { deleteActivityLocked } from './activities-delete.helper';

export interface ActivityCreateInput {
  tenant_id: string;
  activity_name: string;
  activity_type: string;
  description?: string;
  coordinator_id?: string;
  meeting_schedule?: string;
  location?: string;
  max_participants?: number;
  status?: string;
}

@Injectable()
export class ActivitiesCoreService {
  constructor(private prisma: PrismaService) {}

  // R51-02: realign the wire to the real extra_curricular_activities columns and
  // resolve/validate the FKs. organization_id is a required NOT-NULL FK derived
  // from the tenant; coordinator_id is a client-supplied staff FK validated
  // in-tenant (Prisma bypasses RLS). The old raw `{...dto}` spread 400'd (DTO
  // names name/category/patron_id/venue/schedule diverged from the columns) or
  // 500'd (missing required organization_id/activity_name/activity_type) on
  // every create. max_participants maps to the max_members column.
  async createActivity(data: ActivityCreateInput) {
    const org = await this.prisma.organizations.findFirst({
      where: { tenant_id: data.tenant_id },
      select: { id: true },
    });
    if (!org) throw new NotFoundException('Organization not found for tenant');
    if (data.coordinator_id) {
      const staff = await this.prisma.staff.findFirst({
        where: {
          id: data.coordinator_id,
          tenant_id: data.tenant_id,
          deleted_at: null,
        },
        select: { id: true },
      });
      if (!staff) throw new NotFoundException('Coordinator not found');
    }
    return this.prisma.extra_curricular_activities.create({
      data: {
        tenant_id: data.tenant_id,
        organization_id: org.id,
        activity_name: data.activity_name,
        activity_type: data.activity_type,
        description: data.description ?? null,
        coordinator_id: data.coordinator_id ?? null,
        meeting_schedule: data.meeting_schedule ?? null,
        location: data.location ?? null,
        max_members: data.max_participants ?? null,
        ...(data.status ? { status: data.status } : {}),
      },
    });
  }

  async findAllActivities(
    tenantId: string,
    filters?: { category?: string; status?: string; search?: string },
    page = 1,
    limit = 25,
  ) {
    const where: Prisma.extra_curricular_activitiesWhereInput = {
      tenant_id: tenantId,
    };

    if (filters?.category) where.activity_type = filters.category;
    if (filters?.status) where.status = filters.status;
    if (filters?.search) {
      where.OR = [
        { activity_name: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.extra_curricular_activities.findMany({
        where,
        include: {
          _count: {
            select: {
              activity_participation: { where: { status: 'active' } },
              activity_sessions: true,
            },
          },
        },
        orderBy: [{ activity_name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.extra_curricular_activities.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }

  async findActivityById(id: string, tenantId: string) {
    const activity = await this.prisma.extra_curricular_activities.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        activity_participation: {
          where: { status: 'active' },
          // PII clamp: participant list renders name/admission only — never
          // date_of_birth/national_id/guardian_*/address (STUDENT-reachable).
          include: { students: { select: STUDENT_IDENTITY_SELECT } },
        },
        activity_sessions: { orderBy: { session_date: 'desc' }, take: 10 },
      },
    });
    if (!activity) throw new NotFoundException('Activity not found');
    return activity;
  }

  async updateActivity(
    id: string,
    tenantId: string,
    data: Prisma.extra_curricular_activitiesUncheckedUpdateInput,
  ) {
    await this.findActivityById(id, tenantId);
    // Mirror createActivity: a client-supplied coordinator_id is a staff FK that
    // must be validated in-tenant (Prisma bypasses RLS) before the write.
    if (typeof data.coordinator_id === 'string') {
      const staff = await this.prisma.staff.findFirst({
        where: {
          id: data.coordinator_id,
          tenant_id: tenantId,
          deleted_at: null,
        },
        select: { id: true },
      });
      if (!staff) throw new NotFoundException('Coordinator not found');
    }
    return this.prisma.extra_curricular_activities.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteActivity(id: string, tenantId: string) {
    await this.findActivityById(id, tenantId);
    // R72 cascade guard, now race-free: both child FKs are onDelete: Cascade, so
    // the dependent count and the delete must run under one FOR UPDATE lock on
    // the activity (see activities-delete.helper.ts).
    return deleteActivityLocked(this.prisma, id, tenantId);
  }

  async getActivitiesStats(tenantId: string) {
    // session_date is @db.Date: today's sessions count as upcoming.
    const startOfToday = await startOfTenantLocalDay(this.prisma, tenantId);
    const [
      totalActivities,
      activeActivities,
      totalParticipation,
      totalSessions,
      upcomingSessions,
      totalHouses,
    ] = await Promise.all([
      this.prisma.extra_curricular_activities.count({
        where: { tenant_id: tenantId },
      }),
      this.prisma.extra_curricular_activities.count({
        where: { tenant_id: tenantId, status: 'active' },
      }),
      this.prisma.activity_participation.count({
        where: { tenant_id: tenantId, status: 'active' },
      }),
      this.prisma.activity_sessions.count({ where: { tenant_id: tenantId } }),
      this.prisma.activity_sessions.count({
        where: { tenant_id: tenantId, session_date: { gte: startOfToday } },
      }),
      this.prisma.houses.count({ where: { tenant_id: tenantId } }),
    ]);

    const byType = await this.prisma.extra_curricular_activities.groupBy({
      by: ['activity_type'],
      where: { tenant_id: tenantId },
      _count: true,
    });

    return {
      totalActivities,
      activeActivities,
      totalParticipation,
      totalSessions,
      upcomingSessions,
      totalHouses,
      activitiesByType: byType,
    };
  }
}
