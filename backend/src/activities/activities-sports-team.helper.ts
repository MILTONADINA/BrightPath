/**
 * J095 (FR-024/FR-025, feature-03 addendum 2026-12-31): the create-team
 * effect — replay, duplicate refusal and the audit fact — extracted from
 * ActivitiesSportsService so the service stays inside its 200-line cap.
 *
 * A team stays a record of the tenant (FR-020); the acting school is written
 * into the audit fact, never into the team row. A repeated intent id answers
 * the team the earlier send already created; a second team of the same name,
 * sport and season in one tenant is refused with the audit fact written
 * before the throw (BP-AUDIT-WRITE-001).
 */
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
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

const DUPLICATE_CODE = 'SPORTS_TEAM.DUPLICATE';

/** P2002 on the (tenant, intent) unique index: a concurrent send won. */
function isUniqueViolation(e: unknown): boolean {
  return (e as { code?: string } | null)?.code === 'P2002';
}

export async function createSportsTeamRecord(
  prisma: PrismaService,
  input: SportsTeamCreateInput,
): Promise<SportsTeamRow> {
  const { tenantId, actorUserId, actingSchoolId, dto } = input;
  const scope = { tenantId, organizationId: actingSchoolId };

  // ONE SEND: a repeated intent id answers the team the earlier send made.
  const earlier = await prisma.sports_teams.findFirst({
    where: { tenant_id: tenantId, intent_id: dto.intent_id },
  });
  if (earlier) return earlier;

  // FR-025: the duplicate identity is name + sport + season within one
  // tenant, matched exactly, without case folding.
  const duplicate = await prisma.sports_teams.findFirst({
    where: {
      tenant_id: tenantId,
      name: dto.name,
      sport: dto.sport,
      season: dto.season ?? null,
    },
  });
  if (duplicate) {
    await writeActivityAudit(prisma, {
      scope,
      actorUserId,
      action: 'activity.sports_team.create_refused',
      resourceType: 'sports_team',
      resourceId: duplicate.id,
      status: 'refused',
      changes: { code: DUPLICATE_CODE },
    });
    throw new ConflictException(
      'A team with this name, sport and season already exists.',
    );
  }

  // FK-tenant guard (sibling of R11-01/R11-02): the coach is a client-supplied
  // optional FK into the staff table. Prisma bypasses RLS, so without this
  // check a tenant-A caller could pass a tenant-B coach_id. Confirm the
  // referenced coach belongs to the caller's tenant (404 on miss) before the
  // write, mirroring assertHousePointsRefsInTenant.
  if (dto.coach_id) {
    const coach = await prisma.staff.findFirst({
      where: { id: dto.coach_id, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!coach) throw new NotFoundException('Coach not found');
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const team = await tx.sports_teams.create({
        data: {
          tenant_id: tenantId,
          name: dto.name,
          sport: dto.sport,
          season: dto.season ?? null,
          category: dto.category ?? null,
          coach_id: dto.coach_id ?? null,
          intent_id: dto.intent_id,
        },
      });
      await writeActivityAudit(tx, {
        scope,
        actorUserId,
        action: 'activity.sports_team.create',
        resourceType: 'sports_team',
        resourceId: team.id,
        status: 'success',
        changes: { sport: team.sport, season: team.season ?? null },
      });
      return team;
    });
  } catch (e) {
    // A concurrent send with the same intent already won the unique index:
    // answer that team rather than failing the second sender.
    if (isUniqueViolation(e)) {
      const raced = await prisma.sports_teams.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      if (raced) return raced;
    }
    throw e;
  }
}
