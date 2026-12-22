import { randomUUID } from 'node:crypto';
import { ActivitiesSportsService } from '../../activities/activities-sports.service';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  learnerRecordKit,
  type LearnerWorld,
} from './learner-record-world.spec-helper';
import type { LearnerRecordDraft } from './learner-record.types';

/** J095 scenarios, run in memory and on PostgreSQL. */
export function membershipScenarios(
  setup: () => Promise<{ prisma: PrismaService; world: LearnerWorld }>,
) {
  const family = 'sports-team-membership';
  const start = async () => {
    const { prisma, world } = await setup();
    const kit = learnerRecordKit(prisma, world, family);
    const team = async (tenant_id: string) =>
      (
        await prisma.sports_teams.create({
          data: { tenant_id, name: 'First XI', sport: 'football' },
        })
      ).id;
    const team_id = await team(world.tenant);
    const join = (
      extra: Partial<LearnerRecordDraft> = {},
    ): LearnerRecordDraft => ({
      intent_id: randomUUID(),
      student_id: world.learner,
      membership: {
        team_id,
        position: 'keeper',
        jersey_number: 1,
        joined_date: '2026-01-10',
      },
      ...extra,
    });
    const draft = (input: LearnerRecordDraft) =>
      kit.records.draft(world.tenant, kit.drafter, family, input);
    const sports = new ActivitiesSportsService(prisma, kit.reader);
    const own: ActorOrganizationScope = {
      tenantWide: false,
      organizationIds: [world.school],
    };
    const athletes = async (scope?: ActorOrganizationScope) =>
      (await sports.getSportsStats(world.tenant, scope)).athletes;
    const members = async (scope?: ActorOrganizationScope) => {
      const teams = await sports.getSportsTeams(world.tenant, scope);
      const found = teams.find((row) => row.id === team_id);
      return found?.sports_team_members ?? [];
    };
    return {
      prisma,
      world,
      ...kit,
      team,
      team_id,
      join,
      draft,
      own,
      athletes,
      members,
    };
  };

  it('LR-AC-1 LR-AC-2: a membership counts only once published, until revoked', async () => {
    const t = await start();
    const first = await t.draft(t.join());
    await expect(t.athletes(t.own)).resolves.toBe(0);
    await expect(t.publish(first.version_id, t.drafter)).rejects.toMatchObject({
      response: { code: 'LEARNER_RECORD.PUBLISH.SELF' },
    });
    await t.publish(first.version_id);
    await expect(t.athletes(t.own)).resolves.toBe(1);
    await expect(t.members(t.own)).resolves.toEqual([
      { id: first.record_id, status: 'active' },
    ]);
    const revoke = await t.draft({
      intent_id: randomUUID(),
      student_id: t.world.learner,
      record_id: first.record_id,
      base_version: 1,
      action: 'REVOKE',
      reason: 'Left the team',
    });
    await expect(t.athletes(t.own)).resolves.toBe(1);
    await t.publish(revoke.version_id);
    await expect(t.athletes(t.own)).resolves.toBe(0);
    await expect(t.members(t.own)).resolves.toEqual([]);
  });

  it('FR-016 LR-AC-3: only a covering school scope sees the membership', async () => {
    const t = await start();
    await t.publish((await t.draft(t.join())).version_id);
    const sibling = {
      tenantWide: false,
      organizationIds: [t.world.siblingSchool],
    };
    await expect(t.athletes(sibling)).resolves.toBe(0);
    await expect(t.members(sibling)).resolves.toEqual([]);
    await expect(t.athletes()).resolves.toBe(0);
    await expect(
      t.athletes({ tenantWide: true, organizationIds: [] }),
    ).resolves.toBe(1);
    // A learner who moved schools is no longer the old school's athlete.
    await t.prisma.students.update({
      where: { id: t.world.learner },
      data: { organization_id: t.world.siblingSchool },
    });
    await expect(t.athletes(t.own)).resolves.toBe(0);
    await expect(t.athletes(sibling)).resolves.toBe(0);
  });

  it('LR-AC-2: an existing roster row stays the identity and is not doubled', async () => {
    const t = await start();
    const existing = await t.prisma.sports_team_members.create({
      data: {
        tenant_id: t.world.tenant,
        team_id: t.team_id,
        student_id: t.world.learner,
        status: 'active',
      },
    });
    const first = await t.draft(t.join());
    await t.publish(first.version_id);
    await expect(t.athletes(t.own)).resolves.toBe(1);
    await expect(t.members(t.own)).resolves.toEqual([
      { id: existing.id, status: 'active' },
    ]);
    // An inactive existing row is not an athlete, and stays as it is.
    await t.prisma.sports_team_members.update({
      where: { id: existing.id },
      data: { status: 'inactive' },
    });
    await expect(t.athletes(t.own)).resolves.toBe(0);
  });

  it('FR-012 LR-AC-3: a team of another tenant is refused', async () => {
    const t = await start();
    const foreign = await t.team(t.world.otherTenant);
    await expect(
      t.draft(t.join({ membership: { team_id: foreign } })),
    ).rejects.toThrow('Sports team not found');
  });
}
