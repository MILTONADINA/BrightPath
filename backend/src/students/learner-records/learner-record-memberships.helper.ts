import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { versionsInForce } from './learner-record-in-force.helper';

export interface GovernedMember {
  team_id: string;
  id: string;
}

/**
 * FR-016: the memberships in force that the caller's schools cover and that no
 * existing roster row already represents. An existing row for the same learner
 * and team stays the identity: nothing is mapped or replaced.
 */
export async function membershipsInForce(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
): Promise<GovernedMember[]> {
  if (!scope.tenantWide && scope.organizationIds.length === 0) return [];
  const rows = await versionsInForce(
    prisma,
    {
      tenantId,
      organizationId: scope.tenantWide
        ? undefined
        : { in: scope.organizationIds },
    },
    'sports-team-membership',
    {},
  );
  if (rows.length === 0) return [];
  // A learner who has since moved is no longer that school's athlete.
  const learners = await prisma.students.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: rows.map((row) => row.student_id) },
    },
    select: { id: true, organization_id: true },
    take: rows.length,
  });
  const schoolOf = new Map(
    learners.map((learner) => [learner.id, learner.organization_id]),
  );
  const held = rows.flatMap((row) =>
    row.membership && schoolOf.get(row.student_id) === row.organization_id
      ? [
          {
            id: row.record_id,
            team_id: row.membership.team_id,
            student_id: row.student_id,
          },
        ]
      : [],
  );
  if (held.length === 0) return [];
  const existing = await prisma.sports_team_members.findMany({
    where: {
      tenant_id: tenantId,
      OR: held.map(({ team_id, student_id }) => ({ team_id, student_id })),
    },
    select: { team_id: true, student_id: true },
    take: held.length,
  });
  const taken = new Set(
    existing.map((row) => `${row.team_id}|${row.student_id}`),
  );
  // Two records for one learner in one team are one athlete.
  const members = new Map<string, GovernedMember>();
  for (const { id, team_id, student_id } of held) {
    const pair = `${team_id}|${student_id}`;
    if (!taken.has(pair)) members.set(pair, { id, team_id });
  }
  return [...members.values()];
}
