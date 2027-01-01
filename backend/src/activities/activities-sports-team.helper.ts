/**
 * J095 (FR-024/FR-025, feature-03 addendum 2026-12-31): the create-team
 * effect. A team stays a record of the tenant (FR-020); the acting school is
 * written into the audit fact, never into the team row.
 *
 * One transaction decides: creators of one tenant take turns on a lock, the
 * live grant is read again behind it, then replay, duplicate and coach are
 * judged on what is committed. Every refusal comes before the first write.
 */
import {
  ConflictException,
  NotFoundException,
  type HttpException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SPORTS_TEAM_MANAGE_CAPABILITY } from './activities-access';
import { writeActivityAudit } from './activities-leaf.helper';
import type { CreateSportsTeamDto } from './dto/activities.dto';

/** The sports_teams row as the generated client types it. */
type SportsTeamRow = Prisma.sports_teamsGetPayload<object>;

export interface SportsTeamCreateInput {
  tenantId: string;
  actorUserId: string;
  actingSchoolId: string;
  dto: CreateSportsTeamDto;
}

type Outcome = { team: SportsTeamRow } | { duplicateId: string };

/** Nothing was written: the same request key may be used again. */
const nothingWritten = <E extends HttpException>(error: E): E =>
  Object.assign(error, { provenNoEffect: true as const });

export const sportsTeamGrantRefusal = (): DomainException =>
  nothingWritten(
    new DomainException(
      ErrorCode.ACTIVITY_CAPABILITY_NOT_GRANTED,
      'This operation is not granted to the caller.',
    ),
  );

const contentOf = (dto: CreateSportsTeamDto) => ({
  name: dto.name,
  sport: dto.sport,
  season: dto.season ?? null,
  category: dto.category ?? null,
  coach_id: dto.coach_id ?? null,
});

/** A repeated intent answers its team only for the content it was sent with. */
function replayOf(
  earlier: SportsTeamRow,
  content: ReturnType<typeof contentOf>,
): SportsTeamRow {
  const same = (Object.keys(content) as (keyof typeof content)[]).every(
    (key) => (earlier[key] ?? null) === content[key],
  );
  if (same) return earlier;
  throw nothingWritten(
    new ConflictException('This request id was already used for another team.'),
  );
}

async function decide(
  tx: Prisma.TransactionClient,
  input: SportsTeamCreateInput,
): Promise<Outcome> {
  const { tenantId, actorUserId, actingSchoolId, dto } = input;
  const content = contentOf(dto);
  const lockKey = `sports-team-create:${tenantId}`;
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
  );
  const held = await holdsCapability(
    tenantId,
    actingSchoolId,
    SPORTS_TEAM_MANAGE_CAPABILITY,
    actorUserId,
    new Date(),
    tx,
  );
  if (!held) throw sportsTeamGrantRefusal();

  const earlier = await tx.sports_teams.findFirst({
    where: { tenant_id: tenantId, intent_id: dto.intent_id },
  });
  if (earlier) return { team: replayOf(earlier, content) };

  // FR-025: name + sport + season within one tenant, matched exactly.
  const duplicate = await tx.sports_teams.findFirst({
    where: {
      tenant_id: tenantId,
      name: content.name,
      sport: content.sport,
      season: content.season,
    },
    select: { id: true },
  });
  if (duplicate) return { duplicateId: duplicate.id };

  // The coach is a person of the acting school, as the picker offers them.
  if (content.coach_id) {
    const coach = await tx.staff.findFirst({
      where: {
        id: content.coach_id,
        tenant_id: tenantId,
        organization_id: actingSchoolId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!coach) throw nothingWritten(new NotFoundException('Coach not found'));
  }

  const team = await tx.sports_teams.create({
    data: { tenant_id: tenantId, intent_id: dto.intent_id, ...content },
  });
  await writeActivityAudit(tx, {
    scope: { tenantId, organizationId: actingSchoolId },
    actorUserId,
    action: 'activity.sports_team.create',
    resourceType: 'sports_team',
    resourceId: team.id,
    status: 'success',
    changes: { sport: team.sport, season: team.season ?? null },
  });
  return { team };
}

export async function createSportsTeamRecord(
  prisma: PrismaService,
  input: SportsTeamCreateInput,
): Promise<SportsTeamRow> {
  const outcome = await prisma.$transaction((tx) => decide(tx, input));
  if ('team' in outcome) return outcome.team;
  await writeActivityAudit(prisma, {
    scope: { tenantId: input.tenantId, organizationId: input.actingSchoolId },
    actorUserId: input.actorUserId,
    action: 'activity.sports_team.create_refused',
    resourceType: 'sports_team',
    resourceId: outcome.duplicateId,
    status: 'refused',
    changes: { code: 'SPORTS_TEAM.DUPLICATE' },
  });
  throw nothingWritten(
    new ConflictException(
      'A team with this name, sport and season already exists.',
    ),
  );
}
