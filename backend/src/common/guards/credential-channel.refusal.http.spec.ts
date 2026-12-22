/**
 * ADR-007 RELEASE-AUTH-AC-006 and §7 (pre-principal amendment, T4), over HTTP:
 *
 * - "A request to any of the three that carries a Bearer token and no portal
 *   cookie is denied at stage two, before the handler, with the registered
 *   503 (AC-006)." The refusal is checked header for header and byte for byte
 *   (minus per-request values) against the release-authority gate's refusal
 *   of a disabled or uncatalogued operation, so a caller cannot tell whether
 *   the portal-only operation exists, is disabled or is admitted.
 * - "A request to any of the three that carries both the portal cookie and a
 *   Bearer token is refused as ambiguous first": that stays 403 MIXED.
 * - A request with no credential at all is NOT given the channel answer: the
 *   channel guard passes it and the route's own authentication answers 401
 *   before the handler. Sign-in's channel term is met by the channel of the
 *   session it issues (T4), never by this pass-through.
 *
 * Real: configureApp, the Nest router and exception layer, HttpExceptionFilter,
 * the surface CredentialChannelGuard, BffWebSessionController and its
 * SupabaseGuard/SupabaseStrategy. Faked: the BFF runtime (lifecycle calls are
 * spies that must never run) and the stage-one release gate, which refuses
 * with the same exported `releaseAuthorityUnavailable()` the real
 * ReleaseAuthorityGate throws for every refusal.
 */
import {
  Controller,
  Get,
  Injectable,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { configureApp } from '../../app-setup';
import { BffWebSessionController } from '../../auth/bff-web-session.controller';
import { BFF_WEB_SESSION_RUNTIME } from '../../auth/bff-web-session.runtime';
import { SupabaseStrategy } from '../../auth/supabase.strategy';
import { PasswordLoginBudgetGuard } from '../../auth-ceremonies/password-login-budget.guard';
import { AbuseBudgetService } from '../abuse-budget/abuse-budget.service';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { PrismaService } from '../../prisma/prisma.service';
import { CredentialChannels } from './credential-channel.decorator';
import { CredentialChannelGuard } from './credential-channel.guard';
import { releaseAuthorityUnavailable } from './release-admission.guard';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.TRUST_PROXY_HOPS = '1';
process.env.API_PUBLIC_URL = 'https://api.example.test';

const STAGE_ONE = 'test.stage-one-verdict';
const COOKIE = '__Host-bp_session=opaque-handle';

/** Stage one: refuses exactly as the release-authority gate does. */
@Injectable()
class StageOneGate implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const verdict = this.reflector.getAllAndOverride<string | undefined>(
      STAGE_ONE,
      [context.getHandler(), context.getClass()],
    );
    if (verdict !== undefined) throw releaseAuthorityUnavailable();
    return true;
  }
}

const handlerRan = jest.fn();
const budgetReserve = jest.fn();

@CredentialChannels('BFF_SESSION')
@Controller('portal-only-fixture')
class PortalOnlyFixtureController {
  @Get('disabled')
  @SetMetadata(STAGE_ONE, 'MANIFEST_DOES_NOT_ENABLE')
  disabled(): { ok: true } {
    handlerRan();
    return { ok: true };
  }
  @Get('uncatalogued')
  @SetMetadata(STAGE_ONE, 'NOT_CATALOGUED')
  uncatalogued(): { ok: true } {
    handlerRan();
    return { ok: true };
  }
}

const lifecycle = {
  passwordLogin: jest.fn(),
  refresh: jest.fn(),
  logout: jest.fn(),
};
const runtime = {
  idleMs: 900_000,
  lifecycle,
  authenticator: {},
  policy: {
    sessionHandle: (req: { headers: { cookie?: string } }) =>
      req.headers.cookie?.includes('__Host-bp_session=') === true
        ? 'opaque-handle'
        : null,
    csrfToken: () => 'csrf',
    clearCookie: () => '__Host-bp_session=; Max-Age=0',
  },
};

const PER_REQUEST = [
  'date',
  'x-request-id',
  'content-length',
  'etag',
  'connection',
  'keep-alive',
];

/** Everything a caller sees except per-request values and its own path. */
function seen(r: request.Response): unknown {
  const headers: Record<string, unknown> = { ...r.headers };
  for (const k of PER_REQUEST) delete headers[k];
  const body = r.body as {
    error?: Record<string, unknown>;
    meta?: Record<string, unknown>;
  };
  const error = body?.error ? { ...body.error } : undefined;
  if (error) {
    delete error.correlation_id;
    delete error.request_id;
  }
  const meta = body?.meta ? { ...body.meta } : undefined;
  if (meta) {
    delete meta.timestamp;
    delete meta.path;
  }
  return { status: r.status, headers, error, meta, success: body?.success };
}

describe('ADR-007 AC-006 channel refusal over HTTP', () => {
  let app: INestApplication;
  const previous = {
    secret: process.env.SUPABASE_JWT_SECRET,
    url: process.env.SUPABASE_URL,
  };

  beforeAll(async () => {
    // Isolated test values (as in auth/bff-web-session.http.spec.ts).
    process.env.SUPABASE_JWT_SECRET =
      'isolated-channel-test-key-not-production';
    process.env.SUPABASE_URL = 'https://identity.brightpath.example';
    const prisma = { $queryRaw: jest.fn() };
    const ref = await Test.createTestingModule({
      imports: [PassportModule],
      controllers: [BffWebSessionController, PortalOnlyFixtureController],
      providers: [
        { provide: APP_GUARD, useClass: StageOneGate },
        { provide: APP_GUARD, useClass: CredentialChannelGuard },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
        { provide: BFF_WEB_SESSION_RUNTIME, useValue: runtime },
        { provide: PrismaService, useValue: prisma },
        // Login's feature-55 budget: a spy that must never be reached here.
        { provide: AbuseBudgetService, useValue: { reserve: budgetReserve } },
        SupabaseStrategy,
      ],
    })
      .overrideGuard(PasswordLoginBudgetGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = ref.createNestApplication({ logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    if (previous.secret === undefined) delete process.env.SUPABASE_JWT_SECRET;
    else process.env.SUPABASE_JWT_SECRET = previous.secret;
    if (previous.url === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previous.url;
  });

  beforeEach(() => {
    handlerRan.mockClear();
    lifecycle.passwordLogin.mockClear();
    lifecycle.refresh.mockClear();
    lifecycle.logout.mockClear();
  });

  const bearer = { Authorization: 'Bearer a.b.c' };

  it('answers a Bearer alone on every web-session operation with the registered 503, before the handler', async () => {
    const agent = request(app.getHttpServer());
    const answers = [
      await agent
        .post('/api/v1/auth/web-session/login')
        .set(bearer)
        .send({ email: 'a@example.test', password: 'p' }),
      await agent.get('/api/v1/auth/web-session/status').set(bearer),
      await agent.post('/api/v1/auth/web-session/refresh').set(bearer),
      await agent.post('/api/v1/auth/web-session/logout').set(bearer),
    ];
    for (const r of answers) {
      expect(r.status).toBe(503);
      expect(r.body.error.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    }
    expect(lifecycle.passwordLogin).not.toHaveBeenCalled();
    expect(lifecycle.refresh).not.toHaveBeenCalled();
    expect(lifecycle.logout).not.toHaveBeenCalled();
    expect(budgetReserve).not.toHaveBeenCalled();
  });

  it('is identical, headers and body, whether the operation is admitted, disabled or uncatalogued', async () => {
    const agent = request(app.getHttpServer());
    const admitted = await agent
      .get('/api/v1/auth/web-session/status')
      .set(bearer);
    const disabled = await agent
      .get('/api/v1/portal-only-fixture/disabled')
      .set(bearer);
    const uncatalogued = await agent
      .get('/api/v1/portal-only-fixture/uncatalogued')
      .set(bearer);
    expect(admitted.status).toBe(503);
    expect(seen(admitted)).toEqual(seen(disabled));
    expect(seen(admitted)).toEqual(seen(uncatalogued));
    expect(handlerRan).not.toHaveBeenCalled();
  });

  it('keeps cookie plus Bearer as the 403 ambiguous refusal, not the 503', async () => {
    const r = await request(app.getHttpServer())
      .get('/api/v1/auth/web-session/status')
      .set({ ...bearer, Cookie: COOKIE });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe('AUTH.CREDENTIAL.MIXED');
  });

  it('gives a no-credential status read the route 401, not the channel 503 and not the handler', async () => {
    const r = await request(app.getHttpServer()).get(
      '/api/v1/auth/web-session/status',
    );
    expect(r.status).toBe(401);
    expect(r.body.error.code).not.toBe('RELEASE_AUTHORITY_UNAVAILABLE');
  });

  it('gives a no-credential refresh and logout the 401 for a missing session, with no lifecycle effect', async () => {
    const agent = request(app.getHttpServer());
    const refresh = await agent.post('/api/v1/auth/web-session/refresh');
    const logout = await agent.post('/api/v1/auth/web-session/logout');
    expect(refresh.status).toBe(401);
    expect(logout.status).toBe(401);
    expect(lifecycle.refresh).not.toHaveBeenCalled();
    expect(lifecycle.logout).not.toHaveBeenCalled();
  });
});
