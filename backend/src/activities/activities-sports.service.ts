import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class ActivitiesSportsService {
  constructor(private prisma: PrismaService) {}

  // ── Houses ────────────────────────────────────────────────────────────
  async findHouses(tenantId: string) {
    return this.prisma.houses.findMany({
      where: { tenant_id: tenantId },
      include: { _count: { select: { student_house_assignments: true } } },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  async createHouse(data: Prisma.housesUncheckedCreateInput) {
    return this.prisma.houses.create({ data });
  }

  async updateHouse(
    id: string,
    tenantId: string,
    data: Prisma.housesUncheckedUpdateInput,
  ) {
    const house = await this.prisma.houses.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!house) throw new NotFoundException('House not found');
    return this.prisma.houses.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async assignStudentToHouse(data: {
    studentId: string;
    houseId: string;
    academicYearId: string;
    tenantId: string;
  }) {
    return this.prisma.student_house_assignments.upsert({
      where: {
        student_id_academic_year_id: {
          student_id: data.studentId,
          academic_year_id: data.academicYearId,
        },
      },
      update: { house_id: data.houseId },
      create: {
        student_id: data.studentId,
        house_id: data.houseId,
        academic_year_id: data.academicYearId,
        tenant_id: data.tenantId,
      },
    });
  }

  async awardHousePoints(data: Prisma.house_pointsUncheckedCreateInput) {
    return this.prisma.house_points.create({ data });
  }

  async deductHousePoints(data: Prisma.house_pointsUncheckedCreateInput) {
    return this.prisma.house_points.create({
      data: { ...data, points: -data.points },
    });
  }

  async getHousePointsLeaderboard(tenantId: string, _academicYearId?: string) {
    const where: Prisma.house_pointsWhereInput = { tenant_id: tenantId };

    const points = await this.prisma.house_points.groupBy({
      by: ['house_id'],
      where,
      _sum: { points: true },
    });

    const houses = await this.prisma.houses.findMany({
      where: { tenant_id: tenantId },
      take: 100,
    });

    const leaderboard = houses.map((house) => ({
      house,
      totalPoints:
        points.find((p) => p.house_id === house.id)?._sum.points ?? 0,
    }));

    return leaderboard.sort(
      (a, b) => (b.totalPoints ?? 0) - (a.totalPoints ?? 0),
    );
  }

  async getHousePointsHistory(houseId: string, tenantId: string) {
    return this.prisma.house_points.findMany({
      where: { house_id: houseId, tenant_id: tenantId },
      include: { students: true },
      orderBy: { awarded_date: 'desc' },
      take: 50,
    });
  }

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
      take: options?.limit ?? 15,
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
