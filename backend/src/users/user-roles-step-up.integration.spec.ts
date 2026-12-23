import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { AuthIdentityController } from '../auth/auth-identity.controller';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { UserRolesController } from './user-roles.controller';
import { UsersRolesAdminService } from './users-roles-admin.service';

type RawCall = [TemplateStringsArray, ...unknown[]];

/**
 * PENDING-MIGRATION-COVERAGE: session_reauth_proofs @ 20260817012200_session_bound_reauth_proofs.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: these raw/Prisma doubles model the desired
 * contract; they do not prove POST /user-roles works in production.
 */
describe('UserRolesController step-up HTTP contract', () => {
  let app: INestApplication;
  const tenantId = '11111111-1111-4111-8111-111111111111';
  const targetUserId = '22222222-2222-4222-8222-222222222222';
  const reauthBySession = new Map<string, Date>();
  const proofKey = (userId: string, tenant: string, session: string) =>
    `${tenant}:${userId}:${session}`;

  const prisma = {
    $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
      callback({
        $executeRaw: jest.fn(async (...call: RawCall) => {
          const sql = Array.from(call[0]).join(' ');
          if (!sql.includes('session_reauth_proofs')) return 1;
          const [tenant, userId, session, authenticatedAt] = call.slice(1) as [
            string,
            string,
            string,
            Date,
          ];
          const key = proofKey(userId, tenant, session);
          const previous = reauthBySession.get(key);
          if (previous && previous >= authenticatedAt) return 0;
          reauthBySession.set(key, authenticatedAt);
          return 1;
        }),
      }),
    ),
    session_reauth_proofs: {
      findFirst: jest.fn(({ where }: { where: Record<string, string> }) => {
        const authenticatedAt = reauthBySession.get(
          proofKey(where.user_id, where.tenant_id, where.session_id),
        );
        return authenticatedAt
          ? { authenticated_at: authenticatedAt, method: 'password' }
          : null;
      }),
    },
  };

  const rolesService = {
    assignRole: jest.fn(
      (userId: string, role: string, tenant: string, actor: string) => ({
        tag: `role-assigned-by-${actor}`,
        user_id: userId,
        role,
        tenant_id: tenant,
      }),
    ),
    setRoles: jest.fn(
      (userId: string, roles: string[], tenant: string, actor: string) => ({
        tag: `roles-replaced-by-${actor}`,
        user_id: userId,
        roles,
        tenant_id: tenant,
      }),
    ),
    listAssignableRoles: jest.fn(() => [
      { role: 'teacher', tag: 'assignable-role-fixture' },
    ]),
    listRoles: jest.fn((userId: string, tenant: string) => [
      {
        id: '33333333-3333-4333-8333-333333333333',
        user_id: userId,
        role: 'teacher',
        tenant_id: tenant,
        tag: 'role-read-fixture',
      },
    ]),
  };

  beforeAll(async () => {
    const authGuard = {
      canActivate: (context: {
        switchToHttp: () => { getRequest: () => Record<string, unknown> };
      }) => {
        const req = context.switchToHttp().getRequest() as {
          headers: Record<string, string | undefined>;
          user?: Record<string, unknown>;
        };
        const authenticatedAt = Number(
          req.headers['x-test-authenticated-at'] ??
            Math.floor(Date.now() / 1000),
        );
        const proofState = req.headers['x-test-proof'];
        req.user = {
          sub: req.headers['x-test-user-id'] ?? 'role-step-up-admin',
          tenant_id: req.headers['x-test-tenant-id'] ?? tenantId,
          sessionId:
            req.headers['x-test-session-id'] ?? 'role-step-up-default-session',
          iat: authenticatedAt,
          ...(proofState === 'fresh' || proofState === 'stale'
            ? { amr: [{ method: 'password', timestamp: authenticatedAt }] }
            : {}),
        };
        return true;
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthIdentityController, UserRolesController],
      providers: [
        RecentReauthGuard,
        { provide: PrismaService, useValue: prisma },
        { provide: UsersRolesAdminService, useValue: rolesService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authGuard)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => app.close());

  beforeEach(() => {
    jest.clearAllMocks();
    reauthBySession.clear();
  });

  it('rejects POST /user-roles without recent verified step-up freshness [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
    const res = await request(app.getHttpServer())
      .post('/user-roles')
      .set('x-test-user-id', 'role-no-step-up-admin')
      .send({ user_id: targetUserId, role: 'teacher' })
      .expect(403);

    // Feature 82 FR-007: the typed step-up denial, not a plain 401.
    expect(res.body).toMatchObject({
      code: 'AUTH.REAUTH.REQUIRED',
      message: 'Recent re-authentication required',
      details: { stepUp: 'REAUTH_REQUIRED' },
    });
    expect(rolesService.assignRole).not.toHaveBeenCalled();
  });

  it('allows POST and PUT role mutations after valid proof established freshness [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
    const actor = 'role-fresh-step-up-admin';
    const authenticatedAt = Math.floor(Date.now() / 1000);
    const reauth = await request(app.getHttpServer())
      .post(`/auth/identity/${actor}/reauth`)
      .set('x-test-user-id', actor)
      .set('x-test-proof', 'fresh')
      .set('x-test-authenticated-at', String(authenticatedAt))
      .send({})
      .expect(201);

    expect(reauth.body).toEqual({
      success: true,
      message: 'Re-authentication recorded',
    });

    const mutation = await request(app.getHttpServer())
      .post('/user-roles')
      .set('x-test-user-id', actor)
      .send({ user_id: targetUserId, role: 'teacher' })
      .expect(201);

    expect(mutation.body).toEqual({
      tag: `role-assigned-by-${actor}`,
      user_id: targetUserId,
      role: 'teacher',
      tenant_id: tenantId,
    });

    const replacement = await request(app.getHttpServer())
      .put(`/user-roles/${targetUserId}`)
      .set('x-test-user-id', actor)
      .send({ roles: ['teacher', 'hod'], expected_roles: ['teacher'] })
      .expect(200);

    expect(replacement.body).toEqual({
      tag: `roles-replaced-by-${actor}`,
      user_id: targetUserId,
      roles: ['teacher', 'hod'],
      tenant_id: tenantId,
    });
  });

  it('rejects stale proof and PUT /user-roles/:id remains uncallable [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
    const actor = 'role-stale-step-up-admin';
    const staleAt = Math.floor(Date.now() / 1000) - 300;
    const reauth = await request(app.getHttpServer())
      .post(`/auth/identity/${actor}/reauth`)
      .set('x-test-user-id', actor)
      .set('x-test-proof', 'stale')
      .set('x-test-authenticated-at', String(staleAt))
      .send({})
      .expect(401);

    expect(reauth.body).toEqual({
      statusCode: 401,
      message: 'Re-authentication proof is stale',
      error: 'Unauthorized',
    });

    const mutation = await request(app.getHttpServer())
      .put(`/user-roles/${targetUserId}`)
      .set('x-test-user-id', actor)
      .send({ roles: ['teacher', 'hod'] })
      .expect(403);

    expect(mutation.body).toMatchObject({
      code: 'AUTH.REAUTH.REQUIRED',
      message: 'Recent re-authentication required',
    });
    expect(rolesService.setRoles).not.toHaveBeenCalled();
  });

  it('rejects replay of the proof that established mutation freshness [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
    const actor = 'role-replayed-step-up-admin';
    const authenticatedAt = Math.floor(Date.now() / 1000);
    const sendProof = () =>
      request(app.getHttpServer())
        .post(`/auth/identity/${actor}/reauth`)
        .set('x-test-user-id', actor)
        .set('x-test-proof', 'fresh')
        .set('x-test-authenticated-at', String(authenticatedAt))
        .send({});

    const first = await sendProof().expect(201);
    const replay = await sendProof().expect(401);

    expect(first.body).toEqual({
      success: true,
      message: 'Re-authentication recorded',
    });
    expect(replay.body).toEqual({
      statusCode: 401,
      message: 'Re-authentication proof already used',
      error: 'Unauthorized',
    });
  });

  it('does not let session B step-up authorize stolen session A [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
    const actor = 'role-two-session-admin';
    const authenticatedAt = Math.floor(Date.now() / 1000);

    await request(app.getHttpServer())
      .post(`/auth/identity/${actor}/reauth`)
      .set('x-test-user-id', actor)
      .set('x-test-session-id', 'session-b-legitimate')
      .set('x-test-proof', 'fresh')
      .set('x-test-authenticated-at', String(authenticatedAt))
      .send({})
      .expect(201);

    await request(app.getHttpServer())
      .post('/user-roles')
      .set('x-test-user-id', actor)
      .set('x-test-session-id', 'session-a-stolen')
      .send({ user_id: targetUserId, role: 'teacher' })
      .expect(403);

    await request(app.getHttpServer())
      .post('/user-roles')
      .set('x-test-user-id', actor)
      .set('x-test-session-id', 'session-b-legitimate')
      .send({ user_id: targetUserId, role: 'teacher' })
      .expect(201);

    expect(reauthBySession.size).toBe(1);
    expect(rolesService.assignRole).toHaveBeenCalledTimes(1);
  });

  it('does not block ordinary role reads that do not change privilege', async () => {
    const assignable = await request(app.getHttpServer())
      .get('/user-roles/all')
      .set('x-test-user-id', 'role-read-only-admin')
      .expect(200);
    const assigned = await request(app.getHttpServer())
      .get(`/user-roles/${targetUserId}`)
      .set('x-test-user-id', 'role-read-only-admin')
      .expect(200);

    expect(assignable.body).toEqual([
      { role: 'teacher', tag: 'assignable-role-fixture' },
    ]);
    expect(assigned.body).toEqual([
      {
        id: '33333333-3333-4333-8333-333333333333',
        user_id: targetUserId,
        role: 'teacher',
        tenant_id: tenantId,
        tag: 'role-read-fixture',
      },
    ]);
  });
});
