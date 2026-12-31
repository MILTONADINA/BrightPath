import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { from, mergeMap, switchMap } from 'rxjs';
import request from 'supertest';
import { AuthController } from '../auth/auth.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { UsersController } from '../users/users.controller';
import { UsersService } from '../users/users.service';
import { UsersProfileService } from '../users/users-profile.service';
import { SecurityService } from '../security/security.service';
import { PrismaService } from '../prisma/prisma.service';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import type { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { UxJourneysCapabilitiesController } from '../ux-journeys/ux-journeys-capabilities.controller';
import { UxJourneysCapabilitiesService } from '../ux-journeys/ux-journeys-capabilities.service';
import {
  UX_OPERATION_GRANTS,
  UX_RELEASE_CATALOGUE,
} from '../ux-journeys/release-catalogue.port';
import { LiveUxOperationGrants } from '../ux-journeys/verified-release-catalogue.adapter';
import { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import { ReleaseCatalogueGateService } from './release-catalogue-gate.service';
import type { ReleaseCatalogueAdmissionService } from './release-catalogue-admission.service';
import { discoverReleaseControllers } from './adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import {
  bffFixture,
  principal,
  SCHOOL_SCOPE,
  signedGate,
  snapshot,
} from './catalogue-owner-pass1.spec-helper';

const routes = [
  ['GET /api/v1/auth/roles', 'identity.self.roles.read'],
  [
    'GET /api/v1/users/me/password-status',
    'identity.self.password_status.read',
  ],
  // features/feature-21 OP-5 and features/feature-41 CR-1 (PROVISIONAL).
  ['GET /api/v1/users/me/profile', 'identity.self.profile.read'],
  ['GET /api/v1/me/capabilities', 'identity.self.capabilities.read'],
] as const;
const entries = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
  routes.some(([binding]) => binding === entry.binding),
);
const saved = process.env.VERCEL;
beforeAll(() => {
  process.env.VERCEL = '1';
});
afterAll(() => {
  if (saved === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = saved;
});

it('release-restricted school shell reads return only the authenticated subject and require exact profile admission', async () => {
  expect(entries).toHaveLength(4);
  const profiles = [
    { id: 'user-a', tenant_id: 'tenant-a', must_change_password: true },
    { id: 'user-a2', tenant_id: 'tenant-a', must_change_password: false },
    { id: 'user-b', tenant_id: 'tenant-b', must_change_password: false },
  ];
  // A signed-in person with no role label and no grant of any kind.
  const bare = {
    id: 'user-none',
    tenant_id: 'tenant-a',
    must_change_password: false,
  };
  const rows = [
    { user_id: 'user-a', tenant_id: 'tenant-a', role: 'teacher' },
    { user_id: 'user-a2', tenant_id: 'tenant-a', role: 'finance_preparer' },
    { user_id: 'user-a', tenant_id: 'tenant-b', role: 'foreign-role' },
    { user_id: 'user-b', tenant_id: 'tenant-b', role: 'school_administrator' },
  ];
  // The one stored grant: the positive control for the empty answer below.
  const stored = [
    {
      id: 'grant-1',
      tenant_id: 'tenant-a',
      organization_id: 'school-a',
      principal_id: 'user-held',
      scope_kind: 'SCHOOL',
      role: 'school_administrator',
      operations: [],
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition: 'NONE',
      status: 'ACTIVE',
      version: 1,
      parent_grant_id: null,
      granted_by: 'namer',
      effective_from: new Date('2020-01-01'),
      effective_to: null,
    },
  ];
  const query = jest.fn(
    (_strings: TemplateStringsArray, ...values: unknown[]) =>
      Promise.resolve([
        {
          role_rows: rows
            .filter(
              (row) =>
                row.user_id === values[0] &&
                (row.tenant_id === values[1] || row.tenant_id === null),
            )
            .map((row) => ({
              ...row,
              organization_id: 'school-a',
              department: null,
              title: null,
            })),
          profile_rows: [],
          family_rows: [],
        },
      ]),
  );
  const findUnique = jest.fn(({ where }: { where: { id: string } }) =>
    Promise.resolve(
      [...profiles, bare].find((row) => row.id === where.id) ?? null,
    ),
  );
  const published = jest.fn((_tenantId: string) =>
    Promise.resolve({
      releaseState: 'ADMITTED' as const,
      published: [
        { operationId: 'BP-GRADE-PUBLISH-001', surfaces: ['portal' as const] },
      ],
    }),
  );
  const granted = jest.fn(
    (..._asked: Parameters<LiveUxOperationGrants['grantedOperations']>) =>
      Promise.resolve(new Set(['BP-GRADE-PUBLISH-001'])),
  );
  const touched = () =>
    query.mock.calls.length +
    findUnique.mock.calls.length +
    published.mock.calls.length +
    granted.mock.calls.length;
  const prisma = asPrisma({
    profiles: { findUnique },
    organizations: {
      findMany: () =>
        Promise.resolve([
          {
            id: 'school-a',
            type: 'school',
            is_active: true,
            archived_at: null,
          },
        ]),
    },
    access_grants: {
      findMany: ({ where }: { where: { principal_id?: string } }) =>
        Promise.resolve(
          stored.filter((row) => row.principal_id === where.principal_id),
        ),
    },
    access_grant_revocations: { findMany: () => Promise.resolve([]) },
    $queryRaw: query,
  });
  const controllers = discoverReleaseControllers([
    AuthController,
    UsersController,
    UxJourneysCapabilitiesController,
  ]);
  let admission = signedGate(
    SCHOOL_SCOPE,
    RELEASE_CATALOGUE_ENTRIES,
    controllers,
  ).gate;
  let current = snapshot();
  let bff = bffFixture(principal(current.subjectId, current.tenantId));
  const module = await Test.createTestingModule({
    controllers: [
      AuthController,
      UsersController,
      UxJourneysCapabilitiesController,
    ],
    providers: [
      UxJourneysCapabilitiesService,
      { provide: UX_RELEASE_CATALOGUE, useValue: { current: published } },
      {
        provide: UX_OPERATION_GRANTS,
        useValue: { grantedOperations: granted },
      },
      UsersService,
      UsersProfileService,
      { provide: PrismaService, useValue: prisma },
      { provide: SecurityService, useValue: {} },
      { provide: 'SUPABASE_CLIENT', useValue: {} },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (ctx: ExecutionContext) => {
        if (!ctx.switchToHttp().getRequest<{ user?: object }>().user)
          throw new UnauthorizedException();
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  app.setGlobalPrefix('api/v1');
  const reflector = new Reflector();
  const catalogue = new ReleaseCatalogueGateService(RELEASE_CATALOGUE_ENTRIES, {
    admittedOperationIds: () => Promise.resolve(new Set<string>()),
  } as ReleaseCatalogueAdmissionService);
  app.useGlobalGuards(
    new ReleaseOperationGuard(
      reflector,
      {
        isDisabledFresh: () => Promise.resolve(false),
      } as ReleaseDisableStateService,
      catalogue,
    ),
    new ReleaseAdmissionGuard(reflector, undefined, undefined, {
      admitRestricted: (ctx) => admission.admitRestricted(ctx),
    }),
    {
      canActivate: async (ctx) => {
        await bff.intake.canActivate(ctx);
        const req = ctx.switchToHttp().getRequest<{ user?: object }>();
        if (req.user) attachSnapshot(req, current);
        return true;
      },
    },
  );
  app.useGlobalInterceptors({
    intercept: (ctx, next) =>
      from(admission.completeAdmission(ctx)).pipe(
        switchMap(() => next.handle()),
        mergeMap(async (body: unknown) => {
          await admission.recheckBeforeFirstByte(
            ctx.switchToHttp().getRequest(),
          );
          return body;
        }),
      ),
  });
  await app.init();
  try {
    for (const profile of profiles) {
      const scope = {
        kind: 'SCHOOL',
        tenant_id: profile.tenant_id,
        leaf_school_id:
          profile.tenant_id === 'tenant-a' ? 'school-a' : 'school-b',
      } as const;
      current = snapshot(profile.id, {
        tenantId: scope.tenant_id,
        leafSchoolId: scope.leaf_school_id,
      });
      bff = bffFixture(principal(profile.id, profile.tenant_id));
      admission = signedGate(
        scope,
        RELEASE_CATALOGUE_ENTRIES,
        controllers,
      ).gate;
      const password = await request(app.getHttpServer())
        .get('/api/v1/users/me/password-status')
        .set(bff.headers)
        .query({ userId: 'victim', tenant_id: 'foreign' })
        .expect(200);
      expect(password.body).toEqual({
        must_change_password: profile.must_change_password,
      });
      expect(findUnique).toHaveBeenLastCalledWith({
        where: { id: profile.id },
        select: { must_change_password: true },
      });
      const roles = await request(app.getHttpServer())
        .get('/api/v1/auth/roles')
        .set(bff.headers)
        .query({ userId: 'victim', tenant_id: 'foreign' })
        .expect(200);
      expect(roles.body.roles).toEqual(
        rows
          .filter(
            (row) =>
              row.user_id === profile.id && row.tenant_id === profile.tenant_id,
          )
          .map((row) => row.role),
      );
      expect(roles.body.authorityVersion).toMatch(/^v1:[0-9a-f]{64}$/);
      expect(roles.body.grant_schools).toEqual([]);
      const own = await request(app.getHttpServer())
        .get('/api/v1/users/me/profile')
        .set(bff.headers)
        .query({ userId: 'victim', tenant_id: 'foreign' })
        .expect(200);
      expect(own.body).toMatchObject({
        id: profile.id,
        tenant_id: profile.tenant_id,
      });
      const projection = await request(app.getHttpServer())
        .get('/api/v1/me/capabilities')
        .set(bff.headers)
        .query({ surface: 'portal' })
        .expect(200);
      expect(projection.body).toMatchObject({
        release_state: 'ADMITTED',
        pagination: 'LIVE_KEYSET',
        items: [{ operation_id: 'BP-GRADE-PUBLISH-001' }],
      });
      expect(published).toHaveBeenLastCalledWith(profile.tenant_id);
      // No acting school was chosen by these sessions.
      expect(granted).toHaveBeenLastCalledWith(
        profile.tenant_id,
        profile.id,
        'portal',
        null,
        true,
      );
    }
    // No label, no grant: their own profile, and an empty capability list read
    // by the real grant port from stored rows.
    const profileReader = await Test.createTestingModule({
      providers: [
        {
          provide: ReleaseAuthorityProfileReader,
          useValue: {
            admittedProfiles: () =>
              Promise.resolve({
                ok: true,
                profiles: [
                  {
                    surface: 'PORTAL',
                    requirements: ['BP-GRADE-PUBLISH-001'],
                    scope: { kind: 'SCHOOL', leaf_school_id: 'school-a' },
                  },
                ],
              }),
          },
        },
      ],
    }).compile();
    const live = new LiveUxOperationGrants(
      prisma,
      profileReader.get(ReleaseAuthorityProfileReader),
    );
    granted.mockImplementation((...asked) => live.grantedOperations(...asked));
    const signIn = (subject: typeof bare, actorSub?: string) => {
      current = snapshot(subject.id);
      bff = bffFixture({
        ...principal(subject.id, subject.tenant_id),
        actorSub,
        impersonationSessionId: actorSub ? 'impersonation-1' : undefined,
      });
      admission = signedGate(
        SCHOOL_SCOPE,
        RELEASE_CATALOGUE_ENTRIES,
        controllers,
      ).gate;
    };
    const read = (path: string) =>
      request(app.getHttpServer())
        .get(path)
        .set(bff.headers)
        .query({ userId: 'user-a', tenant_id: 'tenant-b', surface: 'portal' });

    signIn(bare);
    findUnique.mockClear();
    const mine = await read('/api/v1/users/me/profile').expect(200);
    expect(mine.body).toMatchObject({ id: bare.id, tenant_id: 'tenant-a' });
    expect(findUnique.mock.calls.map(([args]) => args.where.id)).not.toContain(
      'user-a',
    );
    const none = await read('/api/v1/me/capabilities').expect(200);
    expect(none.body.items).toEqual([]);

    // The same port gives a holder of one live grant row the operation.
    signIn({ ...bare, id: 'user-held' });
    const held = await read('/api/v1/me/capabilities').expect(200);
    expect(held.body.items).toMatchObject([
      { operation_id: 'BP-GRADE-PUBLISH-001' },
    ]);

    // An impersonated session reads the session subject's own profile only
    // (CR-2), never the person acting behind it, and is published no operation:
    // the grant port is not asked at all (BM-100).
    signIn(bare, 'user-a');
    findUnique.mockClear();
    granted.mockClear();
    const target = await read('/api/v1/users/me/profile').expect(200);
    expect(target.body).toMatchObject({ id: bare.id });
    expect(findUnique.mock.calls.map(([args]) => args.where.id)).not.toContain(
      'user-a',
    );
    const targets = await read('/api/v1/me/capabilities').expect(200);
    expect(targets.body.items).toEqual([]);
    expect(granted).not.toHaveBeenCalled();

    current = snapshot('user-b', {
      tenantId: 'tenant-b',
      leafSchoolId: 'school-b',
    });
    for (const [binding] of routes) {
      const path = binding.slice(4);
      const reads = touched();
      await request(app.getHttpServer()).get(path).expect(401);
      expect(touched()).toBe(reads);
      admission = signedGate(
        SCHOOL_SCOPE,
        RELEASE_CATALOGUE_ENTRIES,
        controllers,
        `backend:${binding}`,
      ).gate;
      await request(app.getHttpServer()).get(path).set(bff.headers).expect(503);
      expect(touched()).toBe(reads);
    }
    current = snapshot('user-a', {
      tenantId: 'tenant-b',
      leafSchoolId: 'school-b',
    });
    bff = bffFixture(principal('user-a', 'tenant-b'));
    admission = signedGate(
      SCHOOL_SCOPE,
      RELEASE_CATALOGUE_ENTRIES,
      controllers,
    ).gate;
    for (const [binding] of routes)
      await request(app.getHttpServer())
        .get(binding.slice(4))
        .set(bff.headers)
        .expect(503);
  } finally {
    await app.close();
  }
});
