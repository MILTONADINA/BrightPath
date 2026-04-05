import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class ActivitiesService {
  constructor(private prisma: PrismaService) {}

  // ========== ACTIVITIES ==========
  async createActivity(
    data: Prisma.extra_curricular_activitiesUncheckedCreateInput,
  ) {
    return this.prisma.extra_curricular_activities.create({ data });
  }

  async findAllActivities(
    tenantId: string,
    filters?: {
      category?: string;
      status?: string;
      search?: string;
    },
    page = 1,
    limit = 25,
  ) {
    const where: Prisma.extra_curricular_activitiesWhereInput = {
      tenant_id: tenantId,
    };

    // Use activity_type instead of category (matches schema)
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
      meta: {
        total,
        page,
        limit,
        hasMore: page * limit < total,
      },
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
    return this.prisma.extra_curricular_activities.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  // ========== PARTICIPATION ==========
  async enrollStudent(data: {
    studentId: string;
    activityId: string;
    role?: string;
    tenantId: string;
    academicYearId?: string;
  }) {
    // Check if already enrolled
    const existing = await this.prisma.activity_participation.findFirst({
      where: {
        student_id: data.studentId,
        activity_id: data.activityId,
        status: 'active',
      },
    });

    if (existing) {
      throw new BadRequestException(
        'Student already enrolled in this activity',
      );
    }

    // Get current academic year if not provided
    let academicYearId = data.academicYearId;
    if (!academicYearId) {
      const currentYear = await this.prisma.academic_years.findFirst({
        where: { tenant_id: data.tenantId, is_current: true },
        select: { id: true },
      });
      if (!currentYear) {
        throw new BadRequestException(
          'No current academic year found. Please specify academicYearId.',
        );
      }
      academicYearId = currentYear.id;
    }

    return this.prisma.activity_participation.create({
      data: {
        student_id: data.studentId,
        activity_id: data.activityId,
        academic_year_id: academicYearId,
        role: data.role || 'member',
        status: 'active',
        joined_date: new Date(),
        tenant_id: data.tenantId,
      },
    });
  }

  async unenrollStudent(participationId: string, tenantId: string) {
    const participation = await this.prisma.activity_participation.findFirst({
      where: { id: participationId, tenant_id: tenantId },
    });

    if (!participation)
      throw new NotFoundException('Participation record not found');

    return this.prisma.activity_participation.update({
      where: { id: participationId },
      data: { status: 'inactive', left_date: new Date() },
    });
  }

  async updateParticipation(
    id: string,
    tenantId: string,
    data: Prisma.activity_participationUncheckedUpdateInput,
  ) {
    const participation = await this.prisma.activity_participation.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!participation) throw new NotFoundException('Participation record not found');
    return this.prisma.activity_participation.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async findParticipation(
    tenantId: string,
    filters?: {
      activityId?: string;
      studentId?: string;
      status?: string;
    },
  ) {
    const where: Prisma.activity_participationWhereInput = {
      tenant_id: tenantId,
    };

    if (filters?.activityId) where.activity_id = filters.activityId;
    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.status) where.status = filters.status;

    return this.prisma.activity_participation.findMany({
      where,
      include: {
        students: true,
        extra_curricular_activities: true,
      },
      orderBy: { joined_date: 'desc' },
      take: 100,
    });
  }

  // ========== SESSIONS ==========
  async createSession(data: Prisma.activity_sessionsUncheckedCreateInput) {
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
    // Use outcome field to store cancellation info (schema doesn't have status/cancellation_reason)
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
    // Get the session with tenant check
    const session = await this.prisma.activity_sessions.findFirst({
      where: { id: sessionId, tenant_id: tenantId },
    });

    if (!session) throw new NotFoundException('Session not found');

    // Update session with attendance taken flag (schema uses attendance_taken boolean)
    // Store attendance summary in outcome field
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

  // ========== HOUSES/TEAMS ==========
  async findHouses(tenantId: string) {
    return this.prisma.houses.findMany({
      where: { tenant_id: tenantId },
      include: {
        _count: {
          select: { student_house_assignments: true },
        },
      },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  async createHouse(data: Prisma.housesUncheckedCreateInput) {
    return this.prisma.houses.create({ data });
  }

  async updateHouse(id: string, tenantId: string, data: Prisma.housesUncheckedUpdateInput) {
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
    // Just upsert the assignment - unique on (student_id, academic_year_id)
    return this.prisma.student_house_assignments.upsert({
      where: {
        student_id_academic_year_id: {
          student_id: data.studentId,
          academic_year_id: data.academicYearId,
        },
      },
      update: {
        house_id: data.houseId,
      },
      create: {
        student_id: data.studentId,
        house_id: data.houseId,
        academic_year_id: data.academicYearId,
        tenant_id: data.tenantId,
      },
    });
  }

  // ========== HOUSE POINTS ==========
  async awardHousePoints(data: Prisma.house_pointsUncheckedCreateInput) {
    return this.prisma.house_points.create({ data });
  }

  async deductHousePoints(data: Prisma.house_pointsUncheckedCreateInput) {
    return this.prisma.house_points.create({
      data: { ...data, points: -data.points },
    });
  }

  async getHousePointsLeaderboard(tenantId: string, _academicYearId?: string) {
    // Note: academic_year_id filter will work after migration 20250101000009 is applied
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

  // ========== STUDENT ACTIVITIES ==========
  async getStudentActivities(studentId: string, tenantId: string) {
    const [participation, houseAssignment] = await Promise.all([
      this.prisma.activity_participation.findMany({
        where: { student_id: studentId, tenant_id: tenantId, status: 'active' },
        include: { extra_curricular_activities: true },
        take: 100,
      }),
      // Note: is_active filter will work after migration 20250101000009 is applied
      this.prisma.student_house_assignments.findFirst({
        where: { student_id: studentId, tenant_id: tenantId },
        include: { houses: true },
        orderBy: { created_at: 'desc' },
      }),
    ]);

    return {
      activities: participation.map((p) => ({
        ...p.extra_curricular_activities,
        role: p.role,
        joinedDate: p.joined_date,
      })),
      house: houseAssignment?.houses,
    };
  }

  // ========== STATS ==========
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
        where: {
          tenant_id: tenantId,
          session_date: { gte: new Date() },
        },
      }),
      this.prisma.houses.count({ where: { tenant_id: tenantId } }),
    ]);

    // Activities by type (not category - matches schema)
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

  // ========== SPORTS TEAMS ==========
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

  // ========== SPORTS EVENTS ==========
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
      data: {
        result: data.result,
        score: data.score,
        updated_at: new Date(),
      },
    });
  }
}
