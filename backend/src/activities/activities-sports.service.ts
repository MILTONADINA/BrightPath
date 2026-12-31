import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { resolveTenantInstant } from '../common/tenant-timezone.util';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ActingSchoolCapabilities } from '../auth/role-grants/acting-school-capability.helper';
import { SPORTS_TEAM_MANAGE_CAPABILITY } from './activities-access';
import { createSportsTeamRecord } from './activities-sports-team.helper';
import type { CreateSportsTeamDto } from './dto/activities.dto';

@Injectable()
export class ActivitiesSportsService {
  constructor(
    private readonly prisma: PrismaService,
    // J095: @Optional keeps the singleton chain a singleton, exactly like the
    // learner-record authority port; absence refuses the create (fails closed).
    @Optional() private readonly actingSchools?: ActingSchoolCapabilities,
  ) {}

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
  }

  // FR-024: the stored school grant is the authority; the role label alone
  // admits nothing. The acting school is written into the audit fact inside
  // the helper, never into the team row (a team stays a tenant record).
  async createSportsTeam(
    actor: { tenantId: string; userId: string },
    data: CreateSportsTeamDto,
  ) {
    const actingSchoolId = this.actingSchools
      ? await this.actingSchools.heldAt(
          actor.tenantId,
          actor.userId,
          SPORTS_TEAM_MANAGE_CAPABILITY,
        )
      : null;
    if (!actingSchoolId) {
      throw new DomainException(
        ErrorCode.ACTIVITY_CAPABILITY_NOT_GRANTED,
        'This operation is not granted to the caller.',
      );
    }
    return createSportsTeamRecord(this.prisma, {
      tenantId: actor.tenantId,
      actorUserId: actor.userId,
      actingSchoolId,
      dto: data,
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
