/**
 * ADR-013 (delegated decision, not owner-signed) — decoy-route tripwire.
 *
 * Proves, over the real configureApp(), Nest router, not-found wrapper and
 * HttpExceptionFilter:
 * - the flag defaults off and only the exact string `true` turns it on;
 * - off, a decoy records nothing;
 * - on, a decoy answers exactly what a never-existing path answers (status,
 *   headers and error envelope, minus per-request values), in both the
 *   ordinary and the release-restricted runtime, and records one catalogued
 *   `tripwire_hit_total` signal carrying only the decoy and method classes;
 * - an ordinary unknown path records nothing;
 * - a recorder failure never changes the answer;
 * - no decoy can collide with a mounted controller route.
 */
import { Controller, Get, type INestApplication } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { join } from 'node:path';
import request = require('supertest');
import { configureApp } from '../../app-setup';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { ErrorCode } from '../../common/errors/error-codes';
import { ProductionSignalService } from '../../audit/production-signal.service';
import {
  admitSignalLabels,
  findSignalClass,
} from '../../audit/production-signal-catalogue.helper';
import { scanApiAuthorityControllerRoutes } from '../../common/api-inventory/api-authority-controller-routes.helper';
import {
  DECOY_CLASSES,
  DECOY_ROUTES,
  decoyClassFor,
} from './decoy-route.catalogue';
import {
  TRIPWIRE_METHOD_CLASSES,
  TRIPWIRE_SIGNAL,
  TRIPWIRES_ENV,
  decoyRouteTripwire,
  mountDecoyRouteTripwire,
  tripwiresEnabled,
} from './decoy-route-tripwire.helper';

@Controller('tripwire-fixture')
class MountedController {
  @Get() read(): { ok: true } {
    return { ok: true };
  }
}

const ORIGIN = 'https://portal.example';
const NEVER = '/api/v1/never-existed-in-any-build';
const NEVER_ROOT = '/never-existed-at-the-root';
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
    message?: unknown;
  };
  const error = body?.error ? { ...body.error } : undefined;
  if (error) {
    delete error.correlation_id;
    delete error.request_id;
    // The ordinary Nest not-found message names the caller's own path.
    if (typeof error.message === 'string') {
      error.message = error.message.replace(/ \/\S*$/, ' <path>');
    }
  }
  const meta = body?.meta ? { ...body.meta } : undefined;
  if (meta) {
    delete meta.timestamp;
    delete meta.path;
  }
  return { status: r.status, headers, error, meta, success: body?.success };
}

function hits(signals: ProductionSignalService) {
  return signals.snapshot().signals.filter((s) => s.name === TRIPWIRE_SIGNAL);
}

const saved = { ...process.env };

async function build(
  env: { restricted: boolean; flag: string | undefined },
  signals: ProductionSignalService,
): Promise<INestApplication> {
  process.env = { ...saved };
  process.env.NODE_ENV = env.restricted ? 'production' : 'test';
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  process.env.FRONTEND_URL = ORIGIN;
  if (env.flag === undefined) delete process.env[TRIPWIRES_ENV];
  else process.env[TRIPWIRES_ENV] = env.flag;
  const ref = await Test.createTestingModule({
    controllers: [MountedController],
    providers: [
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
      { provide: ProductionSignalService, useValue: signals },
    ],
  }).compile();
  const app = ref.createNestApplication({ logger: false });
  configureApp(app, { skipCors: true });
  await app.init();
  return app;
}

afterAll(() => {
  process.env = saved;
});

describe('ADR-013 flag: off by default', () => {
  it('only the exact string "true" enables the tripwire', () => {
    expect(tripwiresEnabled({})).toBe(false);
    for (const v of ['', 'TRUE', 'True', '1', 'yes', 'on', ' true', 'true ']) {
      expect(tripwiresEnabled({ [TRIPWIRES_ENV]: v })).toBe(false);
    }
    expect(tripwiresEnabled({ [TRIPWIRES_ENV]: 'true' })).toBe(true);
  });

  it('with the flag unset nothing is mounted and no service is resolved', () => {
    const app = { use: jest.fn(), get: jest.fn() };
    expect(mountDecoyRouteTripwire(app, {})).toBe(false);
    expect(app.use).not.toHaveBeenCalled();
    expect(app.get).not.toHaveBeenCalled();
  });

  it('with the flag on but no signal service, nothing is mounted and a warning says so', () => {
    const app = {
      use: jest.fn(),
      get: jest.fn(() => {
        throw new Error('no provider');
      }),
    };
    const logger = { warn: jest.fn(), log: jest.fn() };
    expect(
      mountDecoyRouteTripwire(app, { [TRIPWIRES_ENV]: 'true' }, logger),
    ).toBe(false);
    expect(app.use).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(
      'tripwire_not_mounted reason=signal_service_unavailable',
    );
  });
});

describe('ADR-013 decoy routes over the real configureApp()', () => {
  for (const restricted of [false, true]) {
    const runtime = restricted ? 'release-restricted' : 'ordinary';

    describe(`${runtime} runtime`, () => {
      const signals = new ProductionSignalService();
      const off = new ProductionSignalService();
      let app: INestApplication;
      let appOff: INestApplication;

      beforeAll(async () => {
        app = await build({ restricted, flag: 'true' }, signals);
        appOff = await build({ restricted, flag: undefined }, off);
      });

      afterAll(async () => {
        await app.close();
        await appOff.close();
      });

      it('the fixture route is still served (the tripwire only observes)', async () => {
        const res = await request(app.getHttpServer()).get(
          '/api/v1/tripwire-fixture',
        );
        expect(res.status).toBe(200);
      });

      for (const decoy of DECOY_ROUTES) {
        it(`${decoy.path}: same answer as a never-existing path, and one hit recorded`, async () => {
          const server = app.getHttpServer();
          const before = hits(signals).reduce((n, s) => n + s.count, 0);
          const never = decoy.path.startsWith('/api/v1/') ? NEVER : NEVER_ROOT;
          for (const probe of [
            (p: string) => request(server).get(p),
            (p: string) => request(server).post(p).send({ a: 1 }),
          ]) {
            expect(seen(await probe(decoy.path))).toEqual(
              seen(await probe(never)),
            );
          }
          const after = hits(signals);
          expect(after.reduce((n, s) => n + s.count, 0)).toBe(before + 2);
          const mine = after.filter(
            (s) => s.labels.decoy_class === decoy.decoyClass,
          );
          expect(mine.map((s) => s.labels.method).sort()).toEqual(
            expect.arrayContaining(['GET', 'POST']),
          );
          for (const s of after) {
            expect(Object.keys(s.labels).sort()).toEqual([
              'decoy_class',
              'method',
            ]);
          }
        });
      }

      it('the shared answer is a 404 with no details', async () => {
        const res = await request(app.getHttpServer()).get(
          DECOY_ROUTES[0].path,
        );
        expect(res.status).toBe(404);
        expect(res.body.error?.details).toBeUndefined();
        if (restricted) {
          expect(res.body.error.code).toBe(
            ErrorCode.RELEASE_OPERATION_DISABLED,
          );
        }
      });

      it('an ordinary unknown path records no hit', async () => {
        const before = JSON.stringify(hits(signals));
        await request(app.getHttpServer()).get(NEVER);
        await request(app.getHttpServer()).get(NEVER_ROOT);
        await request(app.getHttpServer()).get('/API/V1/DEBUG/CONFIG');
        expect(JSON.stringify(hits(signals))).toBe(before);
      });

      it('with the flag off a decoy records nothing and answers the same', async () => {
        for (const decoy of DECOY_ROUTES) {
          const never = decoy.path.startsWith('/api/v1/') ? NEVER : NEVER_ROOT;
          const server = appOff.getHttpServer();
          expect(seen(await request(server).get(decoy.path))).toEqual(
            seen(await request(server).get(never)),
          );
        }
        expect(hits(off)).toEqual([]);
        expect(off.snapshot().refused_total).toBe(0);
      });
    });
  }
});

describe('ADR-013 observer contract', () => {
  function run(path: string, method: string, record: jest.Mock) {
    const next = jest.fn();
    const logger = { warn: jest.fn() };
    decoyRouteTripwire(record, logger)(
      { path, method } as never,
      {} as never,
      next,
    );
    return { next, logger };
  }

  it('a recorder failure never stops the request and is logged without the path', () => {
    const record = jest.fn(() => {
      throw new Error('store down');
    });
    const { next, logger } = run('/api/v1/debug/config', 'GET', record);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
    expect(logger.warn).toHaveBeenCalledWith(
      'tripwire_record_failed decoy_class=debug_dump',
    );
  });

  it('a non-decoy path is passed on untouched with the default logger', () => {
    const record = jest.fn();
    const next = jest.fn();
    decoyRouteTripwire(record)(
      { path: '/api/v1/tripwire-fixture', method: 'GET' } as never,
      {} as never,
      next,
    );
    expect(record).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith();
  });

  it('only the method class is recorded', () => {
    const record = jest.fn();
    run('/.env', 'DELETE', record);
    run('/.env', 'HEAD', record);
    expect(record.mock.calls).toEqual([
      [TRIPWIRE_SIGNAL, { decoy_class: 'secret_file', method: 'other' }],
      [TRIPWIRE_SIGNAL, { decoy_class: 'secret_file', method: 'HEAD' }],
    ]);
  });

  it('matching is exact: one trailing slash only, no case, encoding or prefix match', () => {
    expect(decoyClassFor('/api/v1/debug/config')).toBe('debug_dump');
    expect(decoyClassFor('/api/v1/debug/config/')).toBe('debug_dump');
    for (const p of [
      '/api/v1/debug/config//',
      '/api/v1/Debug/config',
      '/api/v1/debug/%63onfig',
      '/api/v1/debug/config/x',
      '/api/v1/debug',
      '/',
      '',
      'x'.repeat(10_000),
      undefined,
      42,
    ]) {
      expect(decoyClassFor(p)).toBeNull();
    }
  });
});

describe('ADR-013 catalogue integrity', () => {
  it('decoy paths are unique, literal and carry a known class', () => {
    const paths = DECOY_ROUTES.map((d) => d.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const d of DECOY_ROUTES) {
      expect(d.path).toMatch(/^\/[A-Za-z0-9._/-]+$/);
      expect(d.path).not.toMatch(/\/$/);
      expect(DECOY_CLASSES).toContain(d.decoyClass);
    }
    for (const c of DECOY_CLASSES) {
      expect(DECOY_ROUTES.some((d) => d.decoyClass === c)).toBe(true);
    }
  });

  it('the signal is catalogued with exactly the decoy and method classes', () => {
    const signal = findSignalClass(TRIPWIRE_SIGNAL);
    expect(signal?.labels).toEqual({
      decoy_class: [...DECOY_CLASSES],
      method: TRIPWIRE_METHOD_CLASSES,
    });
    expect(signal?.runbook).toBe('Tripwire hit');
    for (const c of DECOY_CLASSES) {
      for (const m of TRIPWIRE_METHOD_CLASSES) {
        expect(
          admitSignalLabels(TRIPWIRE_SIGNAL, { decoy_class: c, method: m }),
        ).not.toBeNull();
      }
    }
  });

  it('no decoy under the API prefix shares a first segment with a mounted route', () => {
    const scan = scanApiAuthorityControllerRoutes(join(__dirname, '../..'));
    expect(scan.routeKeys.length).toBeGreaterThan(100);
    const firstSegments = new Set(
      scan.routeKeys.map((k) => k.split(' ')[1].split('/')[3] ?? ''),
    );
    // A parameter as the first segment would match every decoy.
    expect([...firstSegments].filter((s) => s.startsWith('{'))).toEqual([]);
    for (const d of DECOY_ROUTES) {
      if (!d.path.startsWith('/api/v1/')) continue;
      expect(firstSegments.has(d.path.split('/')[3])).toBe(false);
    }
    // Controllers the scan cannot read literally are listed for review.
    for (const u of scan.unsupported) {
      for (const d of DECOY_ROUTES) {
        expect(u).not.toContain(d.path.split('/')[3]);
      }
    }
  });
});
