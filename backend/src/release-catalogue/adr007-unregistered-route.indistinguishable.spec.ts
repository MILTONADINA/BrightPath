/**
 * Independent verification of O-53-4 (gap 3): in a release-restricted
 * runtime a caller cannot tell "compiled but denied", "absent from this
 * build" and "never existed" apart, header for header and byte for byte
 * (minus the per-request correlation id, date and the caller's own echoed
 * path), over the full configureApp() of both entry shapes (main.ts with
 * Nest CORS, serverless.ts with skipCors).
 *
 * Real: configureApp (helmet, no-store headers, CORS, body cap, parsers,
 * prefix, the not-found wrapper, Swagger gating), the Nest router and
 * exception layer, HttpExceptionFilter, ReleaseOperationGuard (its denial of a
 * compiled handler that is not a typed catalogue entry), and the build
 * exclusion over RELEASE_CATALOGUE_ENTRIES. Faked: the emergency-disable read
 * (never disabled), the catalogue lookup (nothing is a compiled typed entry),
 * Prisma and the cache behind HealthController. The other global guards of
 * app.module are not mounted; none runs for an unmatched path.
 */
import { Controller, Get, Post, type INestApplication } from '@nestjs/common';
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
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import {
  PRACTICE_STACK_MARKER,
  PRACTICE_STACK_MARKER_VALUE,
} from '../release-authority/practice-release-stack.helper';
import { ReleaseCatalogueGateService } from './release-catalogue-gate.service';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { discoverReleaseControllers } from './adr007-release-inventory.helper';
import { excludeNonAdmittedHandlers } from './adr007-release-exclusion.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.TRUST_PROXY_HOPS = '1';
process.env.API_PUBLIC_URL = 'https://api.example.test';

/** Compiled, mounted, not a typed catalogue entry: the guard denies it. */
@Controller('gap3v-uncatalogued')
class UncataloguedController {
  @Get() read(): { ok: true } {
    return { ok: true };
  }
  @Post() write(): { ok: true } {
    return { ok: true };
  }
}

const ORIGIN = 'https://portal.example';
const DISABLED = '/api/v1/gap3v-uncatalogued';
const ABSENT = '/api/v1/health/detailed';
const NEVER = '/api/v1/never-existed-in-any-build';

async function build(skipCors: boolean): Promise<INestApplication> {
  const ref = await Test.createTestingModule({
    controllers: [HealthController, UncataloguedController],
    providers: [
      {
        provide: CRON_AUTHENTICATION_HEALTH,
        useValue: cronAuthenticationHealth,
      },
      { provide: APP_GUARD, useClass: ReleaseOperationGuard },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
      {
        provide: ReleaseDisableStateService,
        useValue: {
          isDisabledFresh: () => Promise.resolve(false),
          isDisabled: () => Promise.resolve(false),
        },
      },
      {
        provide: ReleaseCatalogueGateService,
        useValue: { isCompiledTypedOperation: () => false },
      },
      { provide: PrismaService, useValue: { $queryRaw: jest.fn() } },
      { provide: CacheService, useValue: { isAvailable: () => true } },
    ],
  }).compile();
  const app = ref.createNestApplication({ logger: false });
  configureApp(app, { skipCors });
  await app.init();
  return app;
}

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

type Probe = (agent: ReturnType<typeof request>, path: string) => request.Test;

const PROBES: Record<string, Probe> = {
  GET: (a, p) => a.get(p),
  'GET with allowed Origin': (a, p) => a.get(p).set('Origin', ORIGIN),
  HEAD: (a, p) => a.head(p),
  'wrong method DELETE': (a, p) => a.delete(p),
  'trailing slash': (a, p) => a.get(`${p}/`),
  'different case': (a, p) => a.get(p.toUpperCase()),
  'url-encoded segment': (a, p) => a.get(p.replace('e', '%65')),
  'invalid percent-encoding': (a, p) => a.get(`${p}/%FF`),
  'very long path': (a, p) => a.get(`${p}/${'a'.repeat(8000)}`),
  'well-formed JSON body': (a, p) => a.post(p).send({ a: 1 }),
  'malformed JSON body': (a, p) =>
    a.post(p).set('Content-Type', 'application/json').send('{bad'),
  'body over the 1 MB cap': (a, p) =>
    a
      .post(p)
      .set('Content-Type', 'application/json')
      .send(`{"a":"${'x'.repeat(1_100_000)}"}`),
  'OPTIONS preflight': (a, p) =>
    a
      .options(p)
      .set('Origin', ORIGIN)
      .set('Access-Control-Request-Method', 'GET'),
  'signed-in with client scope': (a, p) =>
    a
      .get(`${p}?tenant_id=t1&school_id=s1`)
      .set('Authorization', 'Bearer header.payload.signature')
      .set('Cookie', '__Host-bp_session=opaque')
      .set('X-Tenant-Id', '20000000-0000-4000-8000-00000000000a'),
};

describe('gap 3 verification: disabled, build-absent and never-existing are indistinguishable', () => {
  const saved = { ...process.env };
  const apps: Record<string, INestApplication> = {};

  beforeAll(async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    process.env.FRONTEND_URL = ORIGIN;
    // Real build exclusion: readiness (GET /health/detailed) is build-absent.
    excludeNonAdmittedHandlers(
      discoverReleaseControllers([HealthController]),
      RELEASE_CATALOGUE_ENTRIES,
      ['meta.health.liveness'],
    );
    apps['main.ts shape'] = await build(false);
    apps['serverless shape'] = await build(true);
  });

  afterAll(async () => {
    for (const app of Object.values(apps)) await app.close();
    process.env = saved;
  });

  for (const shape of ['main.ts shape', 'serverless shape']) {
    for (const [name, probe] of Object.entries(PROBES)) {
      it(`${shape}, ${name}: one answer for all three`, async () => {
        const agent = () => request(apps[shape].getHttpServer());
        const disabled = seen(await probe(agent(), DISABLED));
        const absent = seen(await probe(agent(), ABSENT));
        const never = seen(await probe(agent(), NEVER));
        expect(absent).toEqual(never);
        expect(disabled).toEqual(never);
      });
    }
  }

  it('the shared answer is the registered 404 in the no-store envelope', async () => {
    const res = await request(apps['main.ts shape'].getHttpServer()).get(
      ABSENT,
    );
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(res.body.error.details).toBeUndefined();
    expect(res.headers['cache-control']).toMatch(/no-store/);
    expect(res.headers['content-type']).toMatch(/^application\/json/);
  });

  it('a wrong method on a mounted, admitted route is the registered 404 (no 405)', async () => {
    const server = apps['main.ts shape'].getHttpServer();
    expect((await request(server).get('/api/v1/health')).status).toBe(200);
    const wrong = seen(await request(server).delete('/api/v1/health'));
    expect(wrong).toEqual(seen(await request(server).delete(NEVER)));
  });

  it('a build-absent pre-auth ceremony path is not folded into the sign-in 401', async () => {
    const server = apps['main.ts shape'].getHttpServer();
    const res = await request(server)
      .post('/api/v1/auth/web-session/login')
      .send({ email: 'a@b.example', password: 'x' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
  });

  it('OpenAPI is not served and its path answers the registered 404', async () => {
    const server = apps['main.ts shape'].getHttpServer();
    for (const p of ['/api/docs', '/api/docs-json']) {
      const res = await request(server).get(p);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    }
  });

  it('the practice-stack marker does not change the restricted predicate', () => {
    const marker = { [PRACTICE_STACK_MARKER]: PRACTICE_STACK_MARKER_VALUE };
    expect(
      isReleaseRestrictedRuntime({ NODE_ENV: 'production', ...marker }),
    ).toBe(true);
    expect(isReleaseRestrictedRuntime({ NODE_ENV: 'test', ...marker })).toBe(
      false,
    );
    expect(isReleaseRestrictedRuntime({ NODE_ENV: 'Production' })).toBe(true);
    expect(isReleaseRestrictedRuntime({ NODE_ENV: '' })).toBe(true);
    expect(isReleaseRestrictedRuntime({})).toBe(true);
  });
});
