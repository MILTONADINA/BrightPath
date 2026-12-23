import {
  Controller,
  Get,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import { sign } from 'jsonwebtoken';
import request from 'supertest';
import { PasswordLoginBudgetGuard } from '../auth-ceremonies/password-login-budget.guard';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import { PrismaService } from '../prisma/prisma.service';
import { BFF_COOKIE, BffHttpPolicy } from './bff-http-policy.helper';
import { BffIntakeGate } from './bff-intake.gate';
import { BffSessionAuthenticator } from './bff-session-authenticator';
import {
  BffSessionCrypto,
  type BffCredentialBinding,
  type BffProviderCredentials,
} from './bff-session-crypto.helper';
import { BffSessionLifecycle } from './bff-session-lifecycle.helper';
import type { BffSessionStore } from './bff-session.store';
import {
  BFF_SUBJECT_REFERENCE_ENV,
  BffSubjectReference,
} from './bff-subject-reference.helper';
import { BffWebSessionController } from './bff-web-session.controller';
import { BFF_WEB_SESSION_RUNTIME } from './bff-web-session.runtime';
import { SupabaseGuard } from './supabase.guard';
import { SupabaseStrategy } from './supabase.strategy';

/**
 * Preflight G3.1, the NestJS half: the ADR-005 same-origin cookie/CSRF
 * boundary and the separate bearer path. Real login controller, intake gate,
 * BFF lifecycle, cookie crypto, origin policy, SupabaseGuard and strategy.
 * Doubles, all named: the session store (in memory), the provider password
 * exchange, the Prisma port and the two login budgets (admitted).
 *
 * Not proven here: a running production-mode artifact, a real provider, MFA,
 * refresh, logout, and what the portal or Flutter bundle does.
 */

const ORIGIN = 'https://portal.brightpath.example';
const PROVIDER = 'https://identity.brightpath.example';
const JWT_SECRET = 'isolated-g31-jwt-test-key-not-production';
const USER = '20000000-0000-4000-8000-000000000031';
const TENANT = '30000000-0000-4000-8000-000000000031';
const REFRESH_TOKEN = 'g31-provider-refresh-token-canary';
const effect = jest.fn();

@Controller('g31-fixture')
@UseGuards(SupabaseGuard)
class BoundaryController {
  @Get('principal')
  principal(@Req() req: Request) {
    const user = req.user as { sub: string; tenant_id: string };
    return { userId: user.sub, tenantId: user.tenant_id };
  }

  @Post('effect')
  mutate() {
    effect();
    return { ok: true };
  }
}

type Store = Pick<
  BffSessionStore,
  | 'beginLogin'
  | 'probeAvailable'
  | 'create'
  | 'load'
  | 'claimRefresh'
  | 'finishRefresh'
  | 'failRefresh'
  | 'revoke'
>;

function memoryStore(crypto: BffSessionCrypto): jest.Mocked<Store> {
  const rows = new Map<
    string,
    {
      binding: BffCredentialBinding;
      credentials: BffProviderCredentials;
      idleExpiresAt: Date;
      absoluteExpiresAt: Date;
    }
  >();
  const unused = () => Promise.reject(new Error('not used by G3.1'));
  return {
    beginLogin: jest.fn(async () => randomUUID()),
    probeAvailable: jest.fn(async () => undefined),
    create: jest.fn(
      async (_attempt, scope, credentials, idle, absolute, _facts) => {
        const binding = { ...scope, sessionId: randomUUID(), generation: 0 };
        const { handle } = crypto.createHandle();
        rows.set(handle, {
          binding,
          credentials,
          idleExpiresAt: idle,
          absoluteExpiresAt: absolute,
        });
        return { handle, binding };
      },
    ),
    load: jest.fn(async (handle: string) => {
      const row = rows.get(handle);
      if (!row) throw new UnauthorizedException('BFF session is unavailable');
      return row;
    }),
    claimRefresh: jest.fn(unused),
    finishRefresh: jest.fn(unused),
    failRefresh: jest.fn(unused),
    revoke: jest.fn(async (handle: string) => rows.delete(handle)),
  };
}

function prismaDouble() {
  return {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({
        tenant_id: TENANT,
        status: 'active',
        must_change_password: false,
      }),
    },
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ status: 'active', is_active: true }),
    },
    user_sessions: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    tenant_subscription: { findUnique: jest.fn() },
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_security_settings: { findUnique: jest.fn() },
    authority_generations: { findMany: jest.fn().mockResolvedValue([]) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    user_mfa: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn().mockResolvedValue([]) },
    organizations: { findFirst: jest.fn().mockResolvedValue(null) },
    public_users: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ status: 'active', deleted_at: null }),
    },
    tenant_lifecycle_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $executeRaw: jest.fn(),
    $queryRaw: jest.fn().mockResolvedValue([{ id: USER }]),
    $transaction: jest.fn(),
  };
}

describe('G3.1 web and bearer credential boundary', () => {
  let app: INestApplication;
  let accessToken: string;
  const previous = {
    secret: process.env.SUPABASE_JWT_SECRET,
    url: process.env.SUPABASE_URL,
    jwks: process.env.AUTH_JWKS_VALIDATION,
  };

  beforeAll(async () => {
    process.env.SUPABASE_JWT_SECRET = JWT_SECRET;
    process.env.SUPABASE_URL = PROVIDER;
    process.env.AUTH_JWKS_VALIDATION = 'dual';
    accessToken = sign(
      { sub: USER, role: 'authenticated', session_id: randomUUID() },
      JWT_SECRET,
      {
        algorithm: 'HS256',
        audience: 'authenticated',
        issuer: `${PROVIDER}/auth/v1`,
        expiresIn: 300,
      },
    );
    const crypto = new BffSessionCrypto('v1', [
      {
        id: 'v1',
        handleKey: Buffer.alloc(32, 3),
        encryptionKey: Buffer.alloc(32, 5),
      },
    ]);
    const prisma = prismaDouble();
    const strategyModule = await Test.createTestingModule({
      providers: [
        SupabaseStrategy,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    const strategy = strategyModule.get(SupabaseStrategy);
    const store = memoryStore(crypto);
    const authenticator = new BffSessionAuthenticator(store, strategy);
    const policy = new BffHttpPolicy(ORIGIN, 3600, crypto);
    const db: Pick<PrismaService, '$queryRaw'> = prisma;
    const runtime = {
      policy,
      authenticator,
      subjectReference: BffSubjectReference.fromEnv({
        [BFF_SUBJECT_REFERENCE_ENV.key]: Buffer.alloc(32, 7).toString(
          'base64url',
        ),
      }),
      idleMs: 900_000,
      lifecycle: new BffSessionLifecycle(
        db,
        store,
        {
          password: jest.fn(async () => ({
            accessToken,
            refreshToken: REFRESH_TOKEN,
          })),
          refresh: jest.fn(),
        },
        strategy,
        authenticator,
        {
          idleMs: 900_000,
          absoluteMs: 3_600_000,
          loginAttemptMs: 60_000,
          refreshAttemptMs: 30_000,
        },
        Date.now,
        { refusalFloorMs: 0 },
      ),
    };
    const module = await Test.createTestingModule({
      imports: [PassportModule],
      controllers: [BffWebSessionController, BoundaryController],
      providers: [
        { provide: BFF_WEB_SESSION_RUNTIME, useValue: runtime },
        { provide: SupabaseStrategy, useValue: strategy },
        { provide: APP_GUARD, useClass: BffIntakeGate },
        {
          provide: AbuseBudgetService,
          useValue: {
            reserve: async () => ({
              allowed: true,
              suppressAmplification: false,
              configVersion: 'test',
            }),
          },
        },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(PasswordLoginBudgetGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    for (const [name, value] of [
      ['SUPABASE_JWT_SECRET', previous.secret],
      ['SUPABASE_URL', previous.url],
      ['AUTH_JWKS_VALIDATION', previous.jwks],
    ] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  it('G3.1 BP-SESSION-CREATE-001 sign-in gives the browser only an opaque HttpOnly cookie and a CSRF token, an unsafe request needs that token, a cookie beside a bearer is refused before any effect, and the bearer path works on its own', async () => {
    const server = app.getHttpServer();
    const browser = {
      Origin: ORIGIN,
      'Sec-Fetch-Site': 'same-origin',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Dest': 'empty',
    };
    const login = await request(server)
      .post('/auth/web-session/login')
      .set(browser)
      .send({ email: 'staff@school.example', password: 'g31-password-value' })
      .expect(200);
    const sent = JSON.stringify([login.headers, login.body]);
    expect(sent).not.toContain(accessToken);
    expect(sent).not.toContain(REFRESH_TOKEN);
    const setCookie = String(login.headers['set-cookie']);
    expect(setCookie).toMatch(
      new RegExp(`^${BFF_COOKIE}=[^;]+; .*HttpOnly; SameSite=Lax`),
    );
    expect(setCookie).toContain('Secure');
    const cookie = setCookie.split(';')[0];
    const csrf = (login.body as { csrfToken: string }).csrfToken;
    expect(csrf).toEqual(expect.any(String));
    const bearer = `Bearer ${accessToken}`;

    const principal = await request(server)
      .get('/g31-fixture/principal')
      .set({ ...browser, Cookie: cookie })
      .expect(200);
    expect(principal.body).toEqual({ userId: USER, tenantId: TENANT });

    const effectWith = (headers: Record<string, string>) =>
      request(server).post('/g31-fixture/effect').set(headers);
    const noToken = await effectWith({ ...browser, Cookie: cookie });
    const badToken = await effectWith({
      ...browser,
      Cookie: cookie,
      'X-BP-CSRF': `${csrf}x`,
    });
    const crossOrigin = await effectWith({
      ...browser,
      Origin: 'https://attacker.example',
      'Sec-Fetch-Site': 'cross-site',
      Cookie: cookie,
      'X-BP-CSRF': csrf,
    });
    const mixed = await effectWith({
      ...browser,
      Cookie: cookie,
      'X-BP-CSRF': csrf,
      Authorization: bearer,
    });
    expect([
      noToken.status,
      badToken.status,
      crossOrigin.status,
      mixed.status,
    ]).toEqual([403, 403, 403, 403]);
    expect((mixed.body as { message: string }).message).toBe(
      'Ambiguous credentials',
    );
    expect(effect).not.toHaveBeenCalled();

    await effectWith({
      ...browser,
      Cookie: cookie,
      'X-BP-CSRF': csrf,
    }).expect(201);
    expect(effect).toHaveBeenCalledTimes(1);

    const native = await request(server)
      .get('/g31-fixture/principal')
      .set({ Authorization: bearer })
      .expect(200);
    expect(native.body).toEqual({ userId: USER, tenantId: TENANT });
  });
});
