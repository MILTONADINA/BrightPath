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
  'BFF_WEB_SESSION_ENABLED',
  'BFF_SESSION_ACTIVE_KEY_ID',
  'BFF_SESSION_KEYS',
  'BFF_IDLE_TIMEOUT_SECONDS',
  'BFF_ABSOLUTE_TIMEOUT_SECONDS',
  'BFF_PORTAL_ORIGIN',
  ['BFF_HAND', 'LE_KEY_V', '1'].join(''),
  'BFF_ENCRYPTION_KEY_V1',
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

// Synthetic deployment settings: the entry has no origin of its own.
function configureOrigins(): void {
  process.env.FRONTEND_URL = 'https://bright-path-ten.vercel.app/';
  process.env.MARKETING_URL = 'https://marketing.example.org';
  process.env.VERCEL_PREVIEW_SCOPE = 'miltons-projects-42574343';
}

async function preflight(origin: string) {
  const { handler } = load();
  const res = makeRes();
  await handler({ method: 'OPTIONS', headers: { origin } }, res);
  return res;
}

const accessHeaders = (res: ReturnType<typeof makeRes>): string[] =>
  Object.keys(res.headers).filter((h) => h.startsWith('Access-Control-'));

const PREVIEW =
  'https://bright-path-ten-abc123-miltons-projects-42574343.vercel.app';

describe('serverless handler — INV-TRUTH-247 no built-in origin', () => {
  it.each([
    'https://bright-path-ten.vercel.app',
    'https://marketing-plum-sigma.vercel.app',
    PREVIEW,
  ])('refuses %s when no origin is configured', async (origin) => {
    const res = await preflight(origin);
    expect(accessHeaders(res)).toEqual([]);
    expect(res.statusCode).toBe(204);
  });

  it.each(['', '   '])(
    'treats %p origin settings as none configured',
    async (blank) => {
      process.env.FRONTEND_URL = blank;
      process.env.MARKETING_URL = blank;
      process.env.VERCEL_PREVIEW_SCOPE = blank;
      expect(accessHeaders(await preflight(PREVIEW))).toEqual([]);
    },
  );

  it.each([
    ['VERCEL_PREVIEW_SCOPE', undefined],
    ['VERCEL_PREVIEW_SCOPE', '.*'],
    ['FRONTEND_URL', undefined],
    ['FRONTEND_URL', 'https://portal.example.org'],
    ['FRONTEND_URL', 'https://a.b.vercel.app'],
  ])('admits no preview origin when %s is %p', async (name, value) => {
    configureOrigins();
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
    expect(accessHeaders(await preflight(PREVIEW))).toEqual([]);
  });

  it('takes the preview project from a configured vercel.app origin', async () => {
    process.env.MARKETING_URL = 'https://other-project.vercel.app';
    process.env.VERCEL_PREVIEW_SCOPE = 'some-team';
    const origin = 'https://other-project-git-dev-some-team.vercel.app';
    const res = await preflight(origin);
    expect(res.headers['Access-Control-Allow-Origin']).toBe(origin);
  });

  it('admits exactly the configured origins', async () => {
    process.env.MARKETING_URL = ' https://marketing.example.org/ ';
    const res = await preflight('https://marketing.example.org');
    expect(res.headers['Access-Control-Allow-Origin']).toBe(
      'https://marketing.example.org',
    );
  });
});

describe('serverless handler — CORS', () => {
  beforeEach(configureOrigins);

  it('echoes a configured origin on a preflight and 204s without bootstrapping', async () => {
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

function enableBff(origin: string): void {
  process.env.BFF_WEB_SESSION_ENABLED = 'true';
  process.env.BFF_SESSION_ACTIVE_KEY_ID = 'v1';
  process.env.BFF_SESSION_KEYS = 'v1';
  process.env.BFF_IDLE_TIMEOUT_SECONDS = '1800';
  process.env.BFF_ABSOLUTE_TIMEOUT_SECONDS = '43200';
  process.env.BFF_PORTAL_ORIGIN = origin;
  process.env['BFF_HANDLE_KEY_V1'] = Buffer.alloc(32, 1).toString('base64url');
  process.env['BFF_ENCRYPTION_KEY_V1'] = Buffer.alloc(32, 2).toString(
    'base64url',
  );
}

describe('serverless handler — FR-009 CORS bound to the BFF origin', () => {
  const PORTAL = 'https://portal.example.com';

  it('FR-009 answers a credentialed preflight only for the exact BFF origin', async () => {
    enableBff(PORTAL);
    process.env.FRONTEND_URL = PORTAL;
    const { handler } = load();
    const res = makeRes();
    await handler({ method: 'OPTIONS', headers: { origin: PORTAL } }, res);
    expect(res.headers['Access-Control-Allow-Origin']).toBe(PORTAL);
    expect(res.headers['Access-Control-Allow-Credentials']).toBe('true');
    expect(res.headers['Access-Control-Allow-Headers']).toContain('X-BP-CSRF');
    expect(res.statusCode).toBe(204);
  });

  it('FR-009 OPTIONS from an unconfigured origin returns no Access-Control header', async () => {
    enableBff(PORTAL);
    const { handler, core } = load();
    for (const origin of [
      'https://evil.example',
      'https://portal.example.com.evil.example',
      'null',
    ]) {
      const res = makeRes();
      await handler({ method: 'OPTIONS', headers: { origin } }, res);
      expect(res.statusCode).toBe(204);
      expect(
        Object.keys(res.headers).filter((h) =>
          h.toLowerCase().startsWith('access-control-'),
        ),
      ).toEqual([]);
    }
    expect(core.NestFactory.create).not.toHaveBeenCalled();
  });

  it('FR-009 an origin from FRONTEND_URL that is not the BFF origin is never credentialed', async () => {
    enableBff(PORTAL);
    process.env.FRONTEND_URL = 'https://other.example.com';
    const { handler } = load();
    const res = makeRes();
    await handler(
      { method: 'GET', headers: { origin: 'https://other.example.com' } },
      res,
    );
    expect(res.headers['Access-Control-Allow-Origin']).toBe(
      'https://other.example.com',
    );
    expect(res.headers['Access-Control-Allow-Credentials']).toBeUndefined();
  });

  it('FR-009 Host and forwarded headers never admit an origin', async () => {
    enableBff(PORTAL);
    const { handler } = load();
    const res = makeRes();
    await handler(
      {
        method: 'OPTIONS',
        headers: {
          origin: 'https://evil.example',
          host: 'portal.example.com',
          'x-forwarded-host': 'evil.example',
          forwarded: 'host=evil.example',
        },
      },
      res,
    );
    expect(res.headers['Access-Control-Allow-Origin']).toBeUndefined();
    expect(res.headers['Access-Control-Allow-Credentials']).toBeUndefined();
  });

  it('FR-009 a malformed BFF origin closes credentialed CORS for every origin', async () => {
    enableBff('http://portal.example.com');
    process.env.FRONTEND_URL = 'http://portal.example.com';
    const { handler } = load();
    const res = makeRes();
    await handler(
      { method: 'GET', headers: { origin: 'http://portal.example.com' } },
      res,
    );
    expect(res.headers['Access-Control-Allow-Credentials']).toBeUndefined();
  });
});

describe('serverless handler — bootstrap + forwarding', () => {
  beforeEach(configureOrigins);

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
