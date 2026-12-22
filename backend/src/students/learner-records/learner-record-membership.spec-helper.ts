import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ParentChildGuard } from '../../common/guards/parent-child.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { LearnerRecordReader } from './learner-record-reader';
import { ActivitiesSportsController } from '../../activities/activities-sports.controller';
import { ActivitiesSportsFacadeService } from '../../activities/activities-sports-facade.service';
import { ActivitiesSportsService } from '../../activities/activities-sports.service';
import { ActivitiesService } from '../../activities/activities.service';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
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
  const apps: INestApplication<App>[] = [];
  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });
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
    const own: ActorOrganizationScope = {
      tenantWide: false,
      organizationIds: [world.school],
    };
    // The real controller over HTTP, with the real sports service below it.
    const service = new ActivitiesSportsService(prisma);
    const moduleRef = await Test.createTestingModule({
      controllers: [ActivitiesSportsController],
      providers: [
        { provide: ActivitiesService, useValue: {} },
        {
          provide: ActivitiesSportsFacadeService,
          useValue: {
            getSportsStats: (id: string) => service.getSportsStats(id),
            getSportsTeams: (id: string) => service.getSportsTeams(id),
          },
        },
        { provide: LearnerRecordReader, useValue: kit.reader },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    let organizationScope: ActorOrganizationScope | undefined;
    const app: INestApplication<App> = moduleRef.createNestApplication({
      logger: false,
    });
    app.use((req: object, _res: unknown, next: () => void) => {
      Object.assign(req, {
        organizationScope,
        user: { sub: kit.drafter, tenant_id: world.tenant },
      });
      next();
    });
    await app.init();
    apps.push(app);
    const get = async <T>(path: string, scope?: ActorOrganizationScope) => {
      organizationScope = scope;
      const response = await request(app.getHttpServer()).get(path).expect(200);
      const body = response.body as T;
      return body;
    };
    const athletes = async (scope?: ActorOrganizationScope) =>
      (await get<{ athletes: number }>('/activities/sports/stats', scope))
        .athletes;
    const members = async (scope?: ActorOrganizationScope) => {
      const teams = await get<
        { id: string; sports_team_members: { id: string; status: string }[] }[]
      >('/activities/sports/teams', scope);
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
