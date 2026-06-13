import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class ActivitiesSportsService {
  constructor(private prisma: PrismaService) {}

  // ── Sports Teams ──────────────────────────────────────────────────────
  async getSportsStats(tenantId: string) {
    const today = new Date();
    const [teams, athletes, upcomingEvents] = await Promise.all([
      this.prisma.sports_teams.count({ where: { tenant_id: tenantId } }),
      this.prisma.sports_team_members.count({
        where: { tenant_id: tenantId, status: 'active' },
      }),
      this.prisma.sports_events.count({
        where: { tenant_id: tenantId, event_date: { gte: today } },
      }),
    ]);

    return { teams, athletes, upcomingEvents, recentWins: 0 };
  }

  async getSportsTeams(tenantId: string) {
    return this.prisma.sports_teams.findMany({
      where: { tenant_id: tenantId },
      include: {
        sports_team_members: { select: { id: true, status: true } },
        staff: { select: { id: true } },
        students: { select: { id: true, first_name: true, last_name: true } },
      },
      orderBy: { sport: 'asc' },
      take: 100,
    });
  }

  async createSportsTeam(
    tenantId: string,
    data: { name: string; sport: string; category?: string; coach_id?: string },
  ) {
    return this.prisma.sports_teams.create({
      data: {
        tenant_id: tenantId,
        name: data.name,
        sport: data.sport,
        category: data.category,
        coach_id: data.coach_id,
      },
    });
  }

  // ── Sports Events ─────────────────────────────────────────────────────
  async getSportsEvents(
    tenantId: string,
    options?: { upcoming?: boolean; limit?: number },
  ) {
    const today = new Date();
    const where: Prisma.sports_eventsWhereInput = { tenant_id: tenantId };

    if (options?.upcoming) {
      where.event_date = { gte: today };
    }

    return this.prisma.sports_events.findMany({
      where,
      orderBy: { event_date: options?.upcoming ? 'asc' : 'desc' },
      take: Math.min(100, Math.max(1, Math.trunc(options?.limit ?? 15) || 15)),
    });
  }

  async createSportsEvent(
    tenantId: string,
    data: {
      name: string;
      sport: string;
      opponent?: string;
      location?: string;
      event_date: string;
      notes?: string;
    },
  ) {
    return this.prisma.sports_events.create({
      data: {
        tenant_id: tenantId,
        event_type: data.sport,
        name: data.name,
        sport: data.sport,
        opponent: data.opponent,
        location: data.location,
        event_date: new Date(data.event_date),
        notes: data.notes,
      },
    });
  }

  async updateSportsEvent(
    id: string,
    tenantId: string,
    data: { result?: string; score?: string },
  ) {
    const event = await this.prisma.sports_events.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!event) throw new NotFoundException('Sports event not found');
    return this.prisma.sports_events.update({
      where: { id },
      data: { result: data.result, score: data.score, updated_at: new Date() },
    });
  }
}
