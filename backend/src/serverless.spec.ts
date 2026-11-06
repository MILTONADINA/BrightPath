/**
 * Tests for serverless.ts — the Vercel Fluid Compute NestJS entry.
 *
 * resolveCorsOrigin() and bootstrap() are module-private, so they are covered
 * THROUGH the exported default handler: the CORS branches by varying
 * req.headers.origin / req.method, and bootstrap by driving a non-OPTIONS
 * request (which lazily bootstraps and forwards to the Express adapter).
 *
 * jest.resetModules() + re-require gives each test a fresh module registry so
 * the module-scoped `bootstrapPromise` memo does not leak across tests.
 */

const mockApp = { init: jest.fn().mockResolvedValue(undefined) };
const mockExpressApp = jest.fn();

jest.mock('@nestjs/core', () => ({
  NestFactory: { create: jest.fn().mockResolvedValue(mockApp) },
}));

jest.mock('@nestjs/platform-express', () => ({
  ExpressAdapter: jest
    .fn()
    .mockImplementation(function ExpressAdapterMock() {}),
}));

jest.mock('express', () => {
  const factory = jest.fn(() => mockExpressApp);
  return { __esModule: true, default: factory };
});

jest.mock('./app.module', () => ({ AppModule: class MockAppModule {} }));

jest.mock('./app-setup', () => ({ configureApp: jest.fn() }));

jest.mock('./common/monitoring/sentry.service', () => ({
  SentryService: jest.fn().mockImplementation(() => ({
    init: jest.fn().mockResolvedValue(undefined),
  })),
}));

type Handler = (req: unknown, res: unknown) => Promise<void>;

interface Loaded {
  handler: Handler;
  core: { NestFactory: { create: jest.Mock } };
  appSetup: { configureApp: jest.Mock };
  sentry: { SentryService: jest.Mock };
}

function load(): Loaded {
  jest.resetModules();
  jest.clearAllMocks();
  mockExpressApp.mockClear();
  const core = require('@nestjs/core');
  const appSetup = require('./app-setup');
  const sentry = require('./common/monitoring/sentry.service');
  const handler = require('./serverless').default as Handler;
  return { handler, core, appSetup, sentry };
}

function makeRes() {
  return {
    headers: {} as Record<string, string>,
    statusCode: 0,
    setHeader: jest.fn(function (this: unknown, k: string, v: string) {
      (this as ReturnType<typeof makeRes>).headers[k] = v;
    }),
    end: jest.fn(),
  };
}

// INV-VERIFY-081 (hermetic env): serverless.ts reads these at module load, so the ambient
// runner environment (e.g. FRONTEND_URL=http://localhost:8080) must not leak in.
const ISOLATED_ENV = [
  'NODE_ENV',
  'FRONTEND_URL',
  'MARKETING_URL',
  'VERCEL_PREVIEW_SCOPE',
] as const;
const SAVED_ENV: Record<string, string | undefined> = {};
for (const key of ISOLATED_ENV) SAVED_ENV[key] = process.env[key];
beforeEach(() => {
  for (const key of ISOLATED_ENV) delete process.env[key];
});
afterEach(() => {
  for (const key of ISOLATED_ENV) {
    const saved = SAVED_ENV[key];
    if (saved === undefined) delete process.env[key];
    else process.env[key] = saved;
  }
});

describe('serverless handler — CORS', () => {
  it('echoes an allowed production-alias origin on a preflight and 204s without bootstrapping', async () => {
    const { handler, core } = load();
    const res = makeRes();
    await handler(
      {
        method: 'OPTIONS',
        headers: { origin: 'https://bright-path-ten.vercel.app' },
      },
      res,
    );
    expect(res.headers['Access-Control-Allow-Origin']).toBe(
      'https://bright-path-ten.vercel.app',
    );
    expect(res.headers['Access-Control-Allow-Credentials']).toBe('true');
    expect(res.headers['Vary']).toBe('Origin');
    expect(res.headers['Access-Control-Allow-Methods']).toContain('OPTIONS');
    expect(res.headers['Access-Control-Allow-Headers']).toContain(
      'Authorization',
    );
    expect(res.headers['Access-Control-Allow-Headers']).toContain(
      'X-Request-Id',
    );
    expect(res.headers['Access-Control-Allow-Headers']).toContain(
      'Idempotency-Key',
    );
    expect(res.headers['Access-Control-Max-Age']).toBe('86400');
    expect(res.statusCode).toBe(204);
    expect(res.end).toHaveBeenCalled();
    // Preflight is answered directly — never bootstraps or forwards.
    expect(core.NestFactory.create).not.toHaveBeenCalled();
    expect(mockExpressApp).not.toHaveBeenCalled();
  });

  it('sends no ACAO header when the preflight carries no Origin', async () => {
    const { handler } = load();
    const res = makeRes();
    await handler({ method: 'OPTIONS', headers: {} }, res);
    expect(res.headers['Access-Control-Allow-Origin']).toBeUndefined();
    expect(res.statusCode).toBe(204);
  });

  it('rejects a look-alike vercel.app origin (CWE-942) — no ACAO, still forwards', async () => {
    const { handler } = load();
    const res = makeRes();
    await handler(
      {
        method: 'GET',
        headers: { origin: 'https://bright-path-evil.vercel.app' },
      },
      res,
    );
    expect(res.headers['Access-Control-Allow-Origin']).toBeUndefined();
    expect(mockExpressApp).toHaveBeenCalled();
  });

  it('honors a scoped Vercel preview origin', async () => {
    const { handler } = load();
    const res = makeRes();
    const origin =
      'https://bright-path-ten-abc123-miltons-projects-42574343.vercel.app';
    await handler({ method: 'GET', headers: { origin } }, res);
    expect(res.headers['Access-Control-Allow-Origin']).toBe(origin);
  });

  it('echoes the raw origin (trailing slash normalized only for matching)', async () => {
    const { handler } = load();
    const res = makeRes();
    const origin = 'https://bright-path-ten.vercel.app/';
    await handler({ method: 'OPTIONS', headers: { origin } }, res);
    expect(res.headers['Access-Control-Allow-Origin']).toBe(origin);
  });

  it('honors a localhost origin outside production but not in production', async () => {
    process.env.NODE_ENV = 'development';
    const dev = load();
    const devRes = makeRes();
    await dev.handler(
      { method: 'OPTIONS', headers: { origin: 'http://localhost:8080' } },
      devRes,
    );
    expect(devRes.headers['Access-Control-Allow-Origin']).toBe(
      'http://localhost:8080',
    );

    process.env.NODE_ENV = 'production';
    const prod = load();
    const prodRes = makeRes();
    await prod.handler(
      { method: 'OPTIONS', headers: { origin: 'http://localhost:8080' } },
      prodRes,
    );
    expect(prodRes.headers['Access-Control-Allow-Origin']).toBeUndefined();
  });
});

describe('serverless handler — bootstrap + forwarding', () => {
  it('bootstraps the Nest app and forwards a GET to the Express adapter', async () => {
    const { handler, core, appSetup, sentry } = load();
    const req = {
      method: 'GET',
      headers: { origin: 'https://bright-path-ten.vercel.app' },
    };
    const res = makeRes();
    await handler(req, res);
    expect(sentry.SentryService).toHaveBeenCalledTimes(1);
    expect(core.NestFactory.create).toHaveBeenCalledTimes(1);
    expect(appSetup.configureApp).toHaveBeenCalledWith(mockApp, {
      skipCors: true,
    });
    expect(mockApp.init).toHaveBeenCalledTimes(1);
    expect(mockExpressApp).toHaveBeenCalledWith(req, res);
    expect(res.headers['Access-Control-Allow-Origin']).toBe(
      'https://bright-path-ten.vercel.app',
    );
  });

  it('memoizes bootstrap across requests — creates the app only once', async () => {
    const { handler, core } = load();
    await handler({ method: 'GET', headers: {} }, makeRes());
    await handler({ method: 'GET', headers: {} }, makeRes());
    expect(core.NestFactory.create).toHaveBeenCalledTimes(1);
    expect(mockExpressApp).toHaveBeenCalledTimes(2);
  });
});
