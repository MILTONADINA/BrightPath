import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { AuthIdentityController } from './auth-identity.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';

type RawCall = [TemplateStringsArray, ...unknown[]];
const sqlText = (call: RawCall): string => Array.from(call[0]).join(' ');
const boundValues = (call: RawCall): unknown[] => call.slice(1);

/**
 * PENDING-MIGRATION-COVERAGE: session_reauth_proofs @ 20260817012200_session_bound_reauth_proofs.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: the raw-SQL double models the desired
 * post-migration contract; it does not prove step-up works in production.
 */
describe('POST /auth/identity/:userId/reauth proof contract', () => {
  let app: INestApplication;
  const executeRaw = jest.fn();
  const prisma = {
    $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
      callback({ $executeRaw: executeRaw }),
    ),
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
          sub: req.headers['x-test-user-id'] ?? 'reauth-default-user',
          tenant_id:
            req.headers['x-test-tenant-id'] ??
            '11111111-1111-4111-8111-111111111111',
          sessionId:
            req.headers['x-test-session-id'] ?? 'reauth-default-session',
          iat: authenticatedAt,
          ...(proofState === 'fresh' || proofState === 'expired'
            ? { amr: [{ method: 'password', timestamp: authenticatedAt }] }
            : {}),
        };
        return true;
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthIdentityController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authGuard)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => app.close());

  beforeEach(() => {
    jest.clearAllMocks();
    executeRaw.mockResolvedValue(1);
  });

  it('rejects a bare authenticated call and does not stamp freshness', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/identity/reauth-bare-attacker/reauth')
      .set('x-test-user-id', 'reauth-bare-attacker')
      .send({})
      .expect(401);

    expect(res.body).toMatchObject({
      statusCode: 401,
      message: 'Fresh password re-authentication proof required',
      error: 'Unauthorized',
    });
    expect(executeRaw).not.toHaveBeenCalled();
  });

  it('accepts a genuine fresh password proof and stamps only its caller and tenant [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
    const authenticatedAt = Math.floor(Date.now() / 1000);
    const res = await request(app.getHttpServer())
      .post('/auth/identity/reauth-valid-proof-user/reauth')
      .set('x-test-user-id', 'reauth-valid-proof-user')
      .set('x-test-proof', 'fresh')
      .set('x-test-authenticated-at', String(authenticatedAt))
      .send({})
      .expect(201);

    expect(res.body).toEqual({
      success: true,
      message: 'Re-authentication recorded',
    });
    const claim = executeRaw.mock.calls[0] as RawCall;
    const display = executeRaw.mock.calls[1] as RawCall;
    expect(sqlText(claim)).toContain('session_reauth_proofs');
    expect(sqlText(display)).toContain('last_reauth_at');
    expect(boundValues(claim)).toContain('reauth-valid-proof-user');
    expect(boundValues(claim)).toContain('reauth-default-session');
    expect(boundValues(claim)).toContain(
      '11111111-1111-4111-8111-111111111111',
    );
    expect(boundValues(claim)).not.toContain('ignored-path-target');
    expect(boundValues(claim)).toContainEqual(new Date(authenticatedAt * 1000));
  });

  it('rejects an expired password proof without stamping freshness', async () => {
    const expiredAt = Math.floor(Date.now() / 1000) - 300;
    const res = await request(app.getHttpServer())
      .post('/auth/identity/reauth-expired-proof-user/reauth')
      .set('x-test-user-id', 'reauth-expired-proof-user')
      .set('x-test-proof', 'expired')
      .set('x-test-authenticated-at', String(expiredAt))
      .send({})
      .expect(401);

    expect(res.body).toMatchObject({
      statusCode: 401,
      message: 'Re-authentication proof is stale',
      error: 'Unauthorized',
    });
    expect(executeRaw).not.toHaveBeenCalled();
  });

  it('rejects replay of an already-consumed proof [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
    const authenticatedAt = Math.floor(Date.now() / 1000);
    let consumed = false;
    executeRaw.mockImplementation((...call: RawCall) => {
      if (!sqlText(call).includes('session_reauth_proofs')) return 1;
      if (consumed) return 0;
      consumed = true;
      return 1;
    });

    const first = await request(app.getHttpServer())
      .post('/auth/identity/reauth-replay-user/reauth')
      .set('x-test-user-id', 'reauth-replay-user')
      .set('x-test-proof', 'fresh')
      .set('x-test-authenticated-at', String(authenticatedAt))
      .send({})
      .expect(201);
    const replay = await request(app.getHttpServer())
      .post('/auth/identity/reauth-replay-user/reauth')
      .set('x-test-user-id', 'reauth-replay-user')
      .set('x-test-proof', 'fresh')
      .set('x-test-authenticated-at', String(authenticatedAt))
      .send({})
      .expect(401);

    expect(first.body).toEqual({
      success: true,
      message: 'Re-authentication recorded',
    });
    expect(replay.body).toMatchObject({
      statusCode: 401,
      message: 'Re-authentication proof already used',
      error: 'Unauthorized',
    });
    expect(executeRaw).toHaveBeenCalledTimes(3);
  });

  it('does not trust a client-supplied success flag as proof', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/identity/reauth-flag-attacker/reauth')
      .set('x-test-user-id', 'reauth-flag-attacker')
      .send({ reauthenticated: true })
      .expect(401);

    expect(res.body).toMatchObject({
      statusCode: 401,
      message: 'Fresh password re-authentication proof required',
      error: 'Unauthorized',
    });
    expect(executeRaw).not.toHaveBeenCalled();
  });
});
