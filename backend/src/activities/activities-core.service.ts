import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class ActivitiesCoreService {
  constructor(private prisma: PrismaService) {}

  async createActivity(
    data: Prisma.extra_curricular_activitiesUncheckedCreateInput,
  ) {
    return this.prisma.extra_curricular_activities.create({ data });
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
        orderBy: { activity_name: 'asc' },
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
          include: { students: true },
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
    return this.prisma.extra_curricular_activities.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteActivity(id: string, tenantId: string) {
    await this.findActivityById(id, tenantId);
    return this.prisma.extra_curricular_activities.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async getActivitiesStats(tenantId: string) {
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
        where: { tenant_id: tenantId, session_date: { gte: new Date() } },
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
