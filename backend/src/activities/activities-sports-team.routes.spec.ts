/**
 * J095 (FR-024/FR-025, feature-03 addendum 2026-12-31): creating a sports
 * team over the real HTTP route, one test per acceptance item.
 *
 * The route is admitted by a STORED school grant (FR-024); the role label
 * alone admits nothing. The acting school is written into the audit fact, not
 * into the team (a team stays a record of the tenant, FR-020). A repeated
 * intent id answers the team the earlier send already created; a second team
 * of the same name, sport and season in one tenant is refused with the audit
 * fact written before the throw.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { carryRequest } from '../auth/role-grants/session-second-factor';
import { ActingSchoolCapabilities } from '../auth/role-grants/acting-school-capability.helper';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';

import { ActivitiesSportsWritesController } from './activities-sports-writes.controller';
import { ActivitiesSportsController } from './activities-sports.controller';
import { LearnerRecordReader } from '../students/learner-records/learner-record-reader';
import { ActivitiesSportsFacadeService } from './activities-sports-facade.service';
import { ActivitiesHousesService } from './activities-houses.service';
import { ActivitiesHousePointsService } from './activities-house-points.service';
import { ActivitiesSportsService } from './activities-sports.service';
import { createSportsTeamRecord } from './activities-sports-team.helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const SIBLING = '20000000-0000-4000-8000-000000000002';
const PERSON = '30000000-0000-4000-8000-000000000001';
const STRANGER = '30000000-0000-4000-8000-000000000002';
const STAFF_ROW = '40000000-0000-4000-8000-000000000001';
const INTENT_A = '50000000-0000-4000-8000-000000000001';
const INTENT_B = '50000000-0000-4000-8000-000000000002';
const CAPABILITY = 'activities.sports_team.manage';
const NOW = new Date('2026-12-31T00:00:00.000Z');

interface GrantRow {
  id: string;
  organization_id: string;
  principal_id: string;
  role: string | null;
  operations: string[];
}

const grantRow = (o: Partial<GrantRow> & { id: string }): GrantRow => ({
  id: o.id,
  organization_id: o.organization_id ?? SCHOOL,
  principal_id: o.principal_id ?? PERSON,
  role: o.role ?? null,
  operations: o.operations ?? [],
  tenant_id: TENANT,
  scope_kind: 'SCHOOL',
  delegable: false,
  mfa_condition: 'NONE',
  status: 'ACTIVE',
  effective_from: new Date('2026-01-01T00:00:00.000Z'),
  effective_to: null,
  purposes: [],
});

const namedGrant = (id: string, organizationId = SCHOOL): GrantRow =>
  grantRow({ id, organization_id: organizationId, operations: [CAPABILITY] });

const staffGrant = (id: string, organizationId = SCHOOL): GrantRow =>
  grantRow({ id, organization_id: organizationId, role: 'teacher' });

/** Minimal structural Prisma double for the whole route (guards included). */
function makeDb(grants: GrantRow[], roleLabel = 'teacher') {
  const teams: Array<Record<string, unknown>> = [];
  const audit: Array<Record<string, unknown>> = [];
  let teamSeq = 0;
  const behindLock: { run?: () => void } = {};

  const branchMatch = (r: GrantRow, b: Record<string, any>): boolean => {
    if (b.role && b.role.in && !b.role.in.includes(r.role)) return false;
    if (b.role === null) {
      return (
        r.role === null &&
        r.delegable === false &&
        (b.operations?.has ? r.operations.includes(b.operations.has) : true)
      );
    }
    return true;
  };

  const grantsTable = {
    findMany: async (args: any = {}) => {
      const w = args?.where ?? {};
      return grants.filter((r) => {
        if (w.tenant_id && r.tenant_id !== w.tenant_id) return false;
        if (w.organization_id && r.organization_id !== w.organization_id)
          return false;
        if (w.principal_id && r.principal_id !== w.principal_id) return false;
        if (w.status && r.status !== w.status) return false;
        if (w.scope_kind && r.scope_kind !== w.scope_kind) return false;
        if (w.id?.gt && !(r.id > w.id.gt)) return false;
        // Every OR of the reader counts: which rows hold THIS capability is one.
        const choices = [w, ...(w.AND ?? [])]
          .map((part: Record<string, any>) => part.OR)
          .filter((or) => or?.some((b: object) => 'role' in b));
        if (
          !choices.every((or) =>
            or.some((b: Record<string, any>) => branchMatch(r, b)),
          )
        )
          return false;
        if (w.role && !branchMatch(r, w)) return false;
        return true;
      });
    },
  };

  const emptyTable = () => ({ findMany: async () => [] });

  const db: any = {
    tenants: {
      findUnique: async () => ({
        id: TENANT,
        status: 'active',
        is_active: true,
      }),
    },
    profiles: {
      findUnique: async ({ where }: any) =>
        where.id === PERSON || where.id === STRANGER
          ? {
              id: where.id,
              tenant_id: TENANT,
              status: 'active',
              organization_id: null,
              updated_at: NOW,
              must_change_password: false,
            }
          : null,
      findFirst: async ({ where }: any) =>
        where.tenant_id === TENANT &&
        (where.id === PERSON || where.id === STRANGER)
          ? { id: where.id, tenant_id: TENANT, status: 'active' }
          : null,
    },
    user_roles: {
      findMany: async () => [
        { role: roleLabel, tenant_id: TENANT, organization_id: SCHOOL },
      ],
    },
    tenant_security_settings: { findUnique: async () => null },
    user_sessions: emptyTable(),
    public_users: { findFirst: async () => null },
    organizations: {
      findMany: async () =>
        [SCHOOL, SIBLING].map((id) => ({
          id,
          tenant_id: TENANT,
          type: 'school',
          is_active: true,
          archived_at: null,
          parent_organization_id: null,
        })),
      findFirst: async ({ where }: any) =>
        [SCHOOL, SIBLING]
          .map((id) => ({
            id,
            tenant_id: TENANT,
            type: 'school',
            is_active: true,
            archived_at: null,
            parent_organization_id: null,
          }))
          .find(
            (o) =>
              (!where.id || o.id === where.id) &&
              (!where.tenant_id || o.tenant_id === where.tenant_id),
          ) ?? null,
    },
    access_grants: grantsTable,
    access_grant_revocations: emptyTable(),
    access_grant_events: emptyTable(),
    access_duty_conflicts: emptyTable(),
    platform_grant_revocations: emptyTable(),
    staff: {
      findFirst: async ({ where }: any) =>
        where.id === STAFF_ROW &&
        where.tenant_id === TENANT &&
        where.organization_id === SCHOOL &&
        where.deleted_at === null
          ? { id: STAFF_ROW, tenant_id: TENANT, deleted_at: null }
          : null,
    },
    audit_logs: {
      create: async ({ data }: any) => {
        audit.push({ id: `audit-${audit.length + 1}`, ...data });
        return data;
      },
      findMany: async () => [...audit],
    },
    sports_teams: {
      create: async ({ data }: any) => {
        teamSeq += 1;
        const row = {
          id: `team-${teamSeq}`,
          created_at: NOW,
          updated_at: NOW,
          ...data,
        };
        teams.push(row);
        return row;
      },
      findMany: async ({ where }: any = {}) =>
        teams.filter(
          (r) => !where?.tenant_id || r.tenant_id === where.tenant_id,
        ),
      findFirst: async ({ where }: any) =>
        teams.find(
          (r) =>
            (!where.tenant_id || r.tenant_id === where.tenant_id) &&
            (where.intent_id === undefined ||
              r.intent_id === where.intent_id) &&
            (where.name === undefined || r.name === where.name) &&
            (where.sport === undefined || r.sport === where.sport) &&
            (where.season === undefined || r.season === where.season),
        ) ?? null,
    },
    // One row answers both the clock read and the session-assurance read:
    // the assurance row carries factor_id + elevated_at + principal_epoch, so
    // the session's second factor is proven for the mfa-REQUIRED capability.
    $queryRaw: async () => [
      {
        epoch_ms: NOW.getTime(),
        isolation: 'read committed',
        factor_id: 'factor-1',
        elevated_at: NOW,
        principal_epoch: 1,
        has_verified_factor: true,
      },
    ],
    // The creators' lock: `behindLock` runs once it is taken.
    $executeRaw: async () => {
      behindLock.run?.();
      return 0;
    },
    $transaction: async (fn: (tx: any) => Promise<unknown>) => {
      const teamsSnap = teams.map((t) => ({ ...t }));
      const auditSnap = audit.map((a) => ({ ...a }));
      try {
        return await fn(db);
      } catch (e) {
        teams.length = 0;
        teams.push(...teamsSnap);
        audit.length = 0;
        audit.push(...auditSnap);
        throw e;
      }
    },
  };

  return { db, teams, audit, grants, behindLock };
}

const signedInGuard = (overrides: Record<string, unknown> = {}) => ({
  canActivate: (ctx: any) => {
    const req = ctx.switchToHttp().getRequest();
    req.user = {
      sub: PERSON,
      userId: PERSON,
      tenant_id: TENANT,
      sessionId: 'session-1',
      ...overrides,
    };
    return true;
  },
});

async function mount(
  db: any,
  guard: ReturnType<typeof signedInGuard>,
  controllers: unknown[] = [ActivitiesSportsWritesController],
) {
  const moduleRef = await Test.createTestingModule({
    controllers: controllers as never,
    providers: [
      ActivitiesSportsFacadeService,
      ActivitiesHousesService,
      ActivitiesHousePointsService,
      ActivitiesSportsService,
      ActingSchoolCapabilities,
      {
        provide: LearnerRecordReader,
        useValue: { memberships: async () => [] },
      },
      { provide: PrismaService, useValue: db },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(guard)
    .useMocker(() => ({}))
    .compile();

  const app: INestApplication = moduleRef.createNestApplication();
  app.use(carryRequest as any);
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  return { app, server: request(app.getHttpServer()) };
}

const teamBody = (overrides: Record<string, unknown> = {}) => ({
  intent_id: INTENT_A,
  name: 'U16 Football',
  sport: 'football',
  season: '2027',
  ...overrides,
});

describe('POST /activities/sports/teams (J095, FR-024/FR-025)', () => {
  it('ST-AC-1: a holder of the stored school capability creates a team at the acting school, and the audit names the school', async () => {
    const world = makeDb([namedGrant('g-named'), staffGrant('g-staff')]);
    const { app, server } = await mount(world.db, signedInGuard());

    const res = await server.post('/activities/sports/teams').send(teamBody());

    expect(res.status).toBe(201);
    expect(world.teams).toHaveLength(1);
    expect(world.teams[0]).toMatchObject({
      tenant_id: TENANT,
      name: 'U16 Football',
      sport: 'football',
      season: '2027',
      intent_id: INTENT_A,
    });
    expect(world.audit).toHaveLength(1);
    expect(world.audit[0]).toMatchObject({
      action: 'activity.sports_team.create',
      resource_type: 'sports_team',
      resource_id: world.teams[0].id,
      school_id: SCHOOL,
      user_id: PERSON,
      status: 'success',
    });
    await app.close();
  });

  it('ST-AC-2: the same request sent twice makes one team, and the replay writes no second audit fact', async () => {
    const world = makeDb([namedGrant('g-named'), staffGrant('g-staff')]);
    const { app, server } = await mount(world.db, signedInGuard());

    const first = await server
      .post('/activities/sports/teams')
      .send(teamBody());
    const replay = await server
      .post('/activities/sports/teams')
      .send(teamBody());

    expect(first.status).toBe(201);
    expect(replay.status).toBe(201);
    expect(replay.body.id).toBe(first.body.id);
    expect(world.teams).toHaveLength(1);
    expect(world.audit.filter((a) => a.status === 'success')).toHaveLength(1);
    await app.close();
  });

  it('ST-AC-2b: a second team of the same name, sport and season in one tenant is refused with the audit fact written before the throw', async () => {
    const world = makeDb([namedGrant('g-named'), staffGrant('g-staff')]);
    const { app, server } = await mount(world.db, signedInGuard());

    const first = await server
      .post('/activities/sports/teams')
      .send(teamBody());
    const second = await server
      .post('/activities/sports/teams')
      .send(teamBody({ intent_id: INTENT_B }));

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
    expect(world.teams).toHaveLength(1);
    expect(world.audit).toHaveLength(2);
    expect(world.audit[1]).toMatchObject({
      action: 'activity.sports_team.create_refused',
      resource_type: 'sports_team',
      resource_id: world.teams[0].id,
      school_id: SCHOOL,
      status: 'refused',
    });
    await app.close();
  });

  it('ST-AC-2c: a repeated request id with other content is refused and leaves the first team as it was', async () => {
    const world = makeDb([namedGrant('g-named'), staffGrant('g-staff')]);
    const { app, server } = await mount(world.db, signedInGuard());

    await server.post('/activities/sports/teams').send(teamBody()).expect(201);
    for (const other of [
      { name: 'U18 Football' },
      { sport: 'netball' },
      { season: '2028' },
      { coach_id: STAFF_ROW },
      { category: 'U16' },
    ])
      await server
        .post('/activities/sports/teams')
        .send(teamBody(other))
        .expect(409);

    expect(world.teams).toHaveLength(1);
    expect(world.teams[0]).toMatchObject({ name: 'U16 Football' });
    await app.close();
  });

  it('ST-AC-2d: a team made by somebody else while this request waited for its turn is seen as a duplicate', async () => {
    const world = makeDb([namedGrant('g-named'), staffGrant('g-staff')]);
    const { app, server } = await mount(world.db, signedInGuard());
    world.behindLock.run = () => {
      world.behindLock.run = undefined;
      world.teams.push({
        id: 'team-other',
        tenant_id: TENANT,
        name: 'U16 Football',
        sport: 'football',
        season: '2027',
        intent_id: INTENT_B,
      });
    };

    await server.post('/activities/sports/teams').send(teamBody()).expect(409);

    expect(world.teams).toHaveLength(1);
    await app.close();
  });

  it('ST-AC-3c: a grant that ends while the request waits for its turn makes nothing, and a replay is refused too', async () => {
    const world = makeDb([namedGrant('g-named'), staffGrant('g-staff')]);
    const { app, server } = await mount(world.db, signedInGuard());
    await server.post('/activities/sports/teams').send(teamBody()).expect(201);
    const written = world.audit.length;
    world.behindLock.run = () => {
      const at = world.grants.findIndex((row) => row.id === 'g-named');
      if (at >= 0) world.grants.splice(at, 1);
    };

    await server.post('/activities/sports/teams').send(teamBody()).expect(403);
    world.grants.push(namedGrant('g-named'));
    await server
      .post('/activities/sports/teams')
      .send(teamBody({ intent_id: INTENT_B, name: 'U18 Football' }))
      .expect(403);

    expect(world.teams).toHaveLength(1);
    expect(world.audit).toHaveLength(written);
    await app.close();
  });

  it('ST-AC-3d: a support session is refused, and a coach of another school is not found', async () => {
    const world = makeDb([namedGrant('g-named'), staffGrant('g-staff')]);
    const support = await mount(
      world.db,
      signedInGuard({
        actorSub: STRANGER,
        impersonationSessionId: 'support-1',
      }),
    );
    await support.server
      .post('/activities/sports/teams')
      .send(teamBody())
      .expect(403);
    await support.app.close();

    const { app, server } = await mount(world.db, signedInGuard());
    await server
      .post('/activities/sports/teams')
      .send(teamBody({ coach_id: STRANGER }))
      .expect(404);
    expect(world.teams).toHaveLength(0);
    expect(world.audit).toHaveLength(0);
    await app.close();
  });

  it('every refusal before the first write says so, for the request-key store', async () => {
    const world = makeDb([namedGrant('g-named'), staffGrant('g-staff')]);
    const dto = teamBody() as never;
    const input = {
      tenantId: TENANT,
      actorUserId: PERSON,
      actingSchoolId: SCHOOL,
    };
    await createSportsTeamRecord(world.db, { ...input, dto });
    for (const refused of [
      { ...input, dto: teamBody({ intent_id: INTENT_B }) as never },
      { ...input, dto: teamBody({ name: 'Other' }) as never },
      {
        ...input,
        dto: teamBody({
          intent_id: INTENT_B,
          name: 'Third',
          coach_id: STRANGER,
        }) as never,
      },
      { ...input, actorUserId: STRANGER, dto },
    ])
      await expect(
        createSportsTeamRecord(world.db, refused),
      ).rejects.toMatchObject({ provenNoEffect: true });
  });

  it('ST-AC-3a: a person in the tenant without the grant is refused before any write', async () => {
    const world = makeDb([namedGrant('g-named'), staffGrant('g-staff')]);
    const { app, server } = await mount(
      world.db,
      signedInGuard({ sub: STRANGER, userId: STRANGER }),
    );

    const res = await server.post('/activities/sports/teams').send(teamBody());

    expect(res.status).toBe(403);
    expect(world.teams).toHaveLength(0);
    expect(world.audit).toHaveLength(0);
    await app.close();
  });

  it('ST-AC-3a2: a person with a role label and another grant, but not this one, is refused', async () => {
    const world = makeDb([
      staffGrant('g-staff'),
      grantRow({ id: 'g-other', operations: ['activity.event.schedule'] }),
    ]);
    const { app, server } = await mount(world.db, signedInGuard());
    await server.post('/activities/sports/teams').send(teamBody()).expect(403);
    expect(world.teams).toHaveLength(0);
    expect(world.audit).toHaveLength(0);
    await app.close();
  });

  it('ST-AC-3b: a holder whose grant sits at another school does not create at the acting school', async () => {
    const world = makeDb([
      namedGrant('g-named-sibling', SIBLING),
      staffGrant('g-staff-sibling', SIBLING),
    ]);
    const { app, server } = await mount(world.db, signedInGuard());

    const res = await server.post('/activities/sports/teams').send(teamBody());

    expect(res.status).toBe(403);
    expect(world.teams).toHaveLength(0);
    expect(world.audit).toHaveLength(0);
    await app.close();
  });

  it('ST-AC-4: the team list answers a holder of the same grant, and a person without it is refused', async () => {
    const world = makeDb(
      [namedGrant('g-named'), staffGrant('g-staff')],
      'accountant',
    );
    world.teams.push({
      id: 'team-0',
      tenant_id: TENANT,
      name: 'U16 Football',
      sport: 'football',
      season: '2027',
      sports_team_members: [],
    });

    const holder = await mount(world.db, signedInGuard(), [
      ActivitiesSportsController,
    ]);
    const list = await holder.server.get('/activities/sports/teams');
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    await holder.app.close();

    const stranger = await mount(
      world.db,
      signedInGuard({ sub: STRANGER, userId: STRANGER }),
      [ActivitiesSportsController],
    );
    const refused = await stranger.server.get('/activities/sports/teams');
    expect(refused.status).toBe(403);
    await stranger.app.close();
  });
});
