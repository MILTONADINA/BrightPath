import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { LearnerRecordReader } from '../students/learner-records/learner-record-reader';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { resolveTenantInstant } from '../common/tenant-timezone.util';

@Injectable()
export class ActivitiesSportsService {
  constructor(
    private prisma: PrismaService,
    /** Bound by importing LearnerRecordsModule (feature 03 FR-016). */
    @Optional() private readonly records?: LearnerRecordReader,
  ) {}

  private governed(tenantId: string, scope?: ActorOrganizationScope) {
    return this.records && scope
      ? this.records.memberships(tenantId, scope)
      : Promise.resolve([]);
  }

  // ── Sports Teams ──────────────────────────────────────────────────────
  async getSportsStats(tenantId: string, scope?: ActorOrganizationScope) {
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

    const published = await this.governed(tenantId, scope);
    return {
      teams,
      athletes: athletes + published.length,
      upcomingEvents,
      recentWins: 0,
    };
  }

  async getSportsTeams(tenantId: string, scope?: ActorOrganizationScope) {
    const existing = await this.prisma.sports_teams.findMany({
      where: { tenant_id: tenantId },
      include: {
        sports_team_members: {
          where: { tenant_id: tenantId },
          select: { id: true, status: true },
        },
        staff: { select: { id: true } },
        students: { select: { id: true, first_name: true, last_name: true } },
      },
      orderBy: { sport: 'asc' },
      take: 100,
    });
    const published = await this.governed(tenantId, scope);
    if (published.length === 0) return existing;
    return existing.map((team) => ({
      ...team,
      sports_team_members: [
        ...team.sports_team_members,
        ...published
          .filter((member) => member.team_id === team.id)
          .map(({ id }) => ({ id, status: 'active' })),
      ],
    }));
  }

  async createSportsTeam(
    tenantId: string,
    data: { name: string; sport: string; category?: string; coach_id?: string },
  ) {
    // FK-tenant guard (sibling of R11-01/R11-02): coach_id is a client-supplied
    // optional FK into the staff table. Prisma bypasses RLS, so without this
    // check a tenant-A caller could pass a tenant-B coach_id — the row would be
    // stamped tenant_id=A but reference a foreign staff member, later leaking
    // that staff id via getSportsTeams' include:{ staff: { select: { id } } }
    // join. Confirm the referenced coach belongs to the caller's tenant (404 on
    // miss) before the write, mirroring assertHousePointsRefsInTenant.
    if (data.coach_id) {
      const coach = await this.prisma.staff.findFirst({
        where: { id: data.coach_id, tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      });
      if (!coach) throw new NotFoundException('Coach not found');
    }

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
        // R120-25 / INV-TIME-001: `new Date(data.event_date)` parsed the
        // offset-less `<input type="datetime-local">` value in the RUNTIME's
        // zone. Vercel runs UTC, so a Nairobi coach entering 15:30 had the
        // fixture stored at 15:30Z and re-rendered as 18:30 — and a 21:30 entry
        // moved to the FOLLOWING calendar day, so the "EEE, MMM d" label on the
        // fixture card was wrong too. The tenant's IANA zone is the authority
        // (not the device's: INV-TIME-001 forbids that as well). A value that
        // already carries `Z`/`±HH:MM` is honoured as written.
        event_date: await resolveTenantInstant(
          this.prisma,
          tenantId,
          data.event_date,
        ),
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
      where: { id, tenant_id: tenantId },
      data: { result: data.result, score: data.score, updated_at: new Date() },
    });
  }
}
