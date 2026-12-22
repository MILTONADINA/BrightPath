/**
 * O-53-4 (feature 53): a path no mounted handler matches answers the one
 * registered 404 RELEASE.OPERATION.DISABLED in a release-restricted runtime,
 * through the real Nest router, exception layer and HttpExceptionFilter.
 * The handler excluded here is removed by the real build exclusion
 * (excludeNonAdmittedHandlers over RELEASE_CATALOGUE_ENTRIES), so the
 * build-absent case is the one the release build produces.
 *
 * The practice-material proof (real loader, registry and fence, throwaway
 * practice root) is adr007-unregistered-route.practice.repo-contract.test.ts.
 */
import {
  Controller,
  Get,
  NotFoundException,
  type CanActivate,
  type INestApplication,
  type PipeTransform,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { configureApp } from '../app-setup';
import {
  CRON_AUTHENTICATION_HEALTH,
  HealthController,
} from '../common/health.controller';
import { cronAuthenticationHealth } from '../common/cron-authentication-health.helper';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { discoverReleaseControllers } from './adr007-release-inventory.helper';
import { excludeNonAdmittedHandlers } from './adr007-release-exclusion.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import {
  answerUnregisteredRoutesAsDisabled,
  unregisteredRouteRefusal,
} from './adr007-unregistered-route.helper';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.TRUST_PROXY_HOPS = '1';
process.env.API_PUBLIC_URL = 'https://api.example.test';

const guardRuns = jest.fn();
const pipeRuns = jest.fn();
const handlerRuns = jest.fn();

class SpyGuard implements CanActivate {
  canActivate(): boolean {
    guardRuns();
    return true;
  }
}

class SpyPipe implements PipeTransform {
  transform(value: unknown): unknown {
    pipeRuns();
    return value;
  }
}

/** Not in the catalogue: never excluded, so it stays mounted. */
@Controller('gap3-mounted')
class MountedController {
  @Get()
  list(): { ok: true } {
    handlerRuns('list');
    return { ok: true };
  }

  @Get('missing-entity')
  missing(): never {
    handlerRuns('missing');
    throw new NotFoundException('Entity not found');
  }
}

const savedNodeEnv = process.env.NODE_ENV;
const HOSTING = ['VERCEL', 'VERCEL_ENV'] as const;
const savedHosting = HOSTING.map((k) => process.env[k]);

function restricted(on: boolean): void {
  process.env.NODE_ENV = on ? 'production' : 'test';
}

async function appWith(
  wire: (app: INestApplication) => void,
): Promise<INestApplication> {
  const ref = await Test.createTestingModule({
    controllers: [HealthController, MountedController],
    providers: [
      {
        provide: CRON_AUTHENTICATION_HEALTH,
        useValue: cronAuthenticationHealth,
      },
      { provide: APP_GUARD, useClass: SpyGuard },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
      { provide: PrismaService, useValue: { $queryRaw: jest.fn() } },
      { provide: CacheService, useValue: { isAvailable: () => true } },
    ],
  }).compile();
  const app = ref.createNestApplication({ logger: false });
  wire(app);
  app.useGlobalPipes(new SpyPipe());
  await app.init();
  return app;
}

/** The error member without the per-request correlation fields. */
function stableError(body: { error: Record<string, unknown> }) {
  const { correlation_id, request_id, ...rest } = body.error;
  expect(typeof correlation_id).toBe('string');
  expect(request_id).toBe(correlation_id);
  return rest;
}

const ABSENT = '/api/v1/health/detailed'; // meta.health.readiness
const NEVER = '/api/v1/no-such-route-in-any-build';

describe('O-53-4: unregistered routes answer the registered disabled code', () => {
  let app: INestApplication;
  let plain: INestApplication;

  beforeAll(async () => {
    for (const k of HOSTING) delete process.env[k];
    // The real build exclusion: only liveness is admitted, so readiness (GET /health/detailed) is
    // build-absent (route metadata deleted) exactly as in a release build.
    excludeNonAdmittedHandlers(
      discoverReleaseControllers([HealthController]),
      RELEASE_CATALOGUE_ENTRIES,
      ['meta.health.liveness'],
    );
    app = await appWith((a) => {
      a.setGlobalPrefix('api/v1');
      answerUnregisteredRoutesAsDisabled(a);
    });
    plain = await appWith((a) => a.setGlobalPrefix('api/v1'));
  });

  afterAll(async () => {
    await app?.close();
    await plain?.close();
    process.env.NODE_ENV = savedNodeEnv;
    HOSTING.forEach((k, i) => {
      if (savedHosting[i] === undefined) delete process.env[k];
      else process.env[k] = savedHosting[i];
    });
  });

  beforeEach(() => {
    restricted(true);
    guardRuns.mockClear();
    pipeRuns.mockClear();
    handlerRuns.mockClear();
  });

  it('the readiness handler is build-absent and liveness stays mounted', async () => {
    const live = await request(app.getHttpServer()).get('/api/v1/health');
    expect(live.status).toBe(200);
    // Before the change this was the generic router 404.
    const before = await request(plain.getHttpServer()).get(ABSENT);
    expect(before.status).toBe(404);
    expect(before.body.error.code).toBe('NOT_FOUND');
  });

  it('a build-absent route answers 404 RELEASE.OPERATION.DISABLED with the standard envelope and no detail', async () => {
    const res = await request(app.getHttpServer()).get(ABSENT);
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.data).toBeNull();
    expect(stableError(res.body)).toEqual({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
      message: 'This operation is not available.',
      message_key: 'error.release.not_available_for_school',
      envelope_version: expect.any(Number),
      retryable: false,
      retryability: 'never',
      reconciliation: 'none',
      client_transition: 'not_available_for_school',
      user_key: expect.any(String),
      next_action: expect.any(String),
    });
    expect(res.body.error.details).toBeUndefined();
    // meta only echoes the caller's own path; the error member names nothing.
    expect(JSON.stringify(res.body.error)).not.toMatch(
      /health|ready|meta\.|Cannot GET|operation_id|binding/i,
    );
    expect(res.headers['cache-control']).toMatch(/no-store/);
  });

  it('a path that matches no route in any build gives the same error member', async () => {
    const absent = await request(app.getHttpServer()).get(ABSENT);
    const never = await request(app.getHttpServer()).post(NEVER).send({});
    const outside = await request(app.getHttpServer()).get(
      '/not-under-the-prefix',
    );
    expect(never.status).toBe(404);
    expect(outside.status).toBe(404);
    expect(stableError(never.body)).toEqual(stableError(absent.body));
    expect(stableError(outside.body)).toEqual(stableError(absent.body));
  });

  it('signed in or signed out, with any client-supplied tenant, school or principal, the answer is the same and nothing runs', async () => {
    const out = await request(app.getHttpServer()).get(ABSENT);
    const signedIn = await request(app.getHttpServer())
      .get(`${ABSENT}?tenant_id=t1&school_id=s1`)
      .set('Authorization', 'Bearer header.payload.signature')
      .set('Cookie', '__Host-bp_session=opaque')
      .set('X-Tenant-Id', '20000000-0000-4000-8000-00000000000a')
      .set('X-School-Id', '20000000-0000-4000-8000-0000000000b1')
      .set('X-Principal-Id', 'someone-else');
    expect(signedIn.status).toBe(out.status);
    expect(stableError(signedIn.body)).toEqual(stableError(out.body));
    expect(guardRuns).not.toHaveBeenCalled();
    expect(pipeRuns).not.toHaveBeenCalled();
    expect(handlerRuns).not.toHaveBeenCalled();
  });

  it('the refusal is the feature-39 guard denial: same code and message', () => {
    const refusal = unregisteredRouteRefusal();
    expect(refusal.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(refusal.getStatus()).toBe(404);
    expect(refusal.getResponse()).toEqual({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
      message: 'This operation is not available.',
      details: null,
    });
  });

  it('entity-level not-found inside a mounted handler keeps its own code (O-53-4)', async () => {
    const res = await request(app.getHttpServer()).get(
      '/api/v1/gap3-mounted/missing-entity',
    );
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(handlerRuns).toHaveBeenCalledWith('missing');
  });

  it('a mounted route still runs its guard, pipe and handler', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/gap3-mounted');
    expect(res.status).toBe(200);
    expect(guardRuns).toHaveBeenCalled();
    expect(handlerRuns).toHaveBeenCalledWith('list');
  });

  it("outside a release-restricted runtime Nest's own not-found answer is unchanged", async () => {
    restricted(false);
    const res = await request(app.getHttpServer()).get(NEVER);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('a hosted runtime is restricted even when NODE_ENV says test', async () => {
    restricted(false);
    process.env.VERCEL = '1';
    try {
      const res = await request(app.getHttpServer()).get(NEVER);
      expect(res.body.error.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    } finally {
      delete process.env.VERCEL;
    }
  });

  it('configureApp installs it on the real application', async () => {
    const configured = await appWith((a) =>
      configureApp(a, { skipCors: true }),
    );
    try {
      const res = await request(configured.getHttpServer()).get(NEVER);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
      expect(res.headers['cache-control']).toMatch(/no-store/);
    } finally {
      await configured.close();
    }
  });

  it('an adapter with no not-found registration is left alone', () => {
    expect(() =>
      answerUnregisteredRoutesAsDisabled({ getHttpAdapter: () => ({}) }),
    ).not.toThrow();
  });
});
