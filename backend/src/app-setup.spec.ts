/**
 * Shared-bootstrap parity: the long-running server (main.ts) and the Vercel
 * serverless entry (serverless.ts) both call configureApp(). These tests pin
 * that both call paths apply the same global middleware, pipes and prefix, and
 * differ only in CORS (serverless answers CORS itself), so the two can't drift.
 *
 * NODE_ENV=production keeps Swagger off, so the fake app needs no OpenAPI plumbing.
 */
import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { BrightPathValidationPipe } from './common/validation/brightpath-validation.pipe';
import { configureApp } from './app-setup';

interface FakeApp {
  app: INestApplication;
  trustProxySet: jest.Mock;
  use: jest.Mock;
  useGlobalInterceptors: jest.Mock;
  useGlobalPipes: jest.Mock;
  setGlobalPrefix: jest.Mock;
  enableCors: jest.Mock;
}

function fakeApp(): FakeApp {
  const trustProxySet = jest.fn();
  const use = jest.fn();
  const useGlobalInterceptors = jest.fn();
  const useGlobalPipes = jest.fn();
  const setGlobalPrefix = jest.fn();
  const enableCors = jest.fn();
  const app = {
    getHttpAdapter: () => ({ getInstance: () => ({ set: trustProxySet }) }),
    use,
    useGlobalInterceptors,
    useGlobalPipes,
    setGlobalPrefix,
    enableCors,
  } as unknown as INestApplication;
  return {
    app,
    trustProxySet,
    use,
    useGlobalInterceptors,
    useGlobalPipes,
    setGlobalPrefix,
    enableCors,
  };
}

const ORIGINAL_ENV = process.env;

beforeEach(() => {
  process.env = { ...ORIGINAL_ENV, NODE_ENV: 'production' };
  delete process.env.TRUST_PROXY_HOPS;
  delete process.env.SWAGGER_EXPORT;
});

afterAll(() => {
  process.env = ORIGINAL_ENV;
});

describe('configureApp — shared bootstrap across both entries', () => {
  it('applies identical global middleware, pipe and prefix on the server and serverless paths', () => {
    const server = fakeApp();
    configureApp(server.app, { allowSwaggerExport: true });
    const serverless = fakeApp();
    configureApp(serverless.app, { skipCors: true });

    for (const fake of [server, serverless]) {
      expect(fake.useGlobalInterceptors).toHaveBeenCalledTimes(1);
      expect(fake.setGlobalPrefix).toHaveBeenCalledWith('api/v1');
      expect(fake.useGlobalPipes).toHaveBeenCalledWith(
        expect.any(ValidationPipe),
      );
      // helmet + no-store cache-control + provider-callback raw (feature 55
      // FR-002) + payment-provider raw (feature 19 FR-023) + video webhook raw
      // (feature 72 FR-003) + communication status callback raw (feature 09
      // FR-013 / feature 55 FR-002) + per-route body cap (feature 79 FR-015) +
      // machine metadata intake + attendance raw + express.json + express.urlencoded
      expect(fake.use).toHaveBeenCalledTimes(11);
      // Each signed-callback prefix keeps its exact raw bytes: mounted on its
      // own path, before the global JSON parser.
      const mounts = fake.use.mock.calls.map((call: unknown[]) => call[0]);
      expect(mounts.slice(3, 8)).toEqual([
        '/api/v1/integrations/:provider/attendance',
        '/api/v1/integrations/callbacks',
        '/api/v1/payments/providers',
        '/api/v1/internal/communication/provider-callback',
        '/api/v1/integrations/video/webhooks',
      ]);
      expect(fake.trustProxySet).toHaveBeenCalledWith('trust proxy', 1);
    }
    expect(server.use.mock.calls.length).toBe(serverless.use.mock.calls.length);
  });

  it('BP-BLUEPRINT-0387-001 FR-002 registers the global pipe with whitelist, forbidNonWhitelisted and transform on both entries', () => {
    for (const options of [{ allowSwaggerExport: true }, { skipCors: true }]) {
      const fake = fakeApp();
      configureApp(fake.app, options);
      const pipe = fake.useGlobalPipes.mock.calls[0][0];
      expect(pipe).toBeInstanceOf(BrightPathValidationPipe);
      expect(
        (pipe as BrightPathValidationPipe).brightPathOptions,
      ).toMatchObject({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
    }
  });

  it('keeps Nest-managed CORS on the server path only (serverless owns CORS itself)', () => {
    const server = fakeApp();
    configureApp(server.app, { allowSwaggerExport: true });
    expect(server.enableCors).toHaveBeenCalledTimes(1);

    const serverless = fakeApp();
    configureApp(serverless.app, { skipCors: true });
    expect(serverless.enableCors).not.toHaveBeenCalled();
  });
});

describe('configureApp — FR-009 CORS bound to the BFF origin', () => {
  const PORTAL = 'https://portal.example.com';

  function corsOriginDecision(origin: string | undefined): unknown[] {
    const fake = fakeApp();
    configureApp(fake.app, { allowSwaggerExport: true });
    const cors = fake.enableCors.mock.calls[0][0] as {
      origin: (o: string | undefined, cb: jest.Mock) => void;
    };
    const cb = jest.fn();
    cors.origin(origin, cb);
    return cb.mock.calls[0];
  }

  function enableBff(origin: string): void {
    process.env.BFF_WEB_SESSION_ENABLED = 'true';
    process.env.BFF_SESSION_ACTIVE_KEY_ID = 'v1';
    process.env.BFF_SESSION_KEYS = 'v1';
    process.env.BFF_IDLE_TIMEOUT_SECONDS = '1800';
    process.env.BFF_ABSOLUTE_TIMEOUT_SECONDS = '43200';
    process.env.BFF_PORTAL_ORIGIN = origin;
    process.env['BFF_HANDLE_KEY_V1'] = Buffer.alloc(32, 1).toString(
      'base64url',
    );
    process.env['BFF_ENCRYPTION_KEY_V1'] = Buffer.alloc(32, 2).toString(
      'base64url',
    );
  }

  it('FR-009 admits only the exact BFF origin for credentialed CORS while the BFF is enabled', () => {
    enableBff(PORTAL);
    process.env.FRONTEND_URL = 'https://other.example.com';
    process.env.MARKETING_URL = 'https://www.example.com';
    expect(corsOriginDecision(PORTAL)).toEqual([null, true]);
    // FRONTEND_URL and MARKETING_URL are no longer credentialed origins.
    expect(corsOriginDecision('https://other.example.com')).toEqual([
      null,
      false,
    ]);
    expect(corsOriginDecision('https://www.example.com')).toEqual([
      null,
      false,
    ]);
  });

  it('FR-009 credentials the BFF origin when it is also a configured origin', () => {
    enableBff(PORTAL);
    process.env.FRONTEND_URL = `${PORTAL}/`;
    expect(corsOriginDecision(PORTAL)).toEqual([null, true]);
    expect(corsOriginDecision('https://evil.example')).toEqual([null, false]);
  });
});

describe('configureApp — trust proxy hops', () => {
  it('trusts the number of hops configured for self-hosted proxies', () => {
    process.env.TRUST_PROXY_HOPS = '2';
    const fake = fakeApp();
    configureApp(fake.app, { allowSwaggerExport: true });
    expect(fake.trustProxySet).toHaveBeenCalledWith('trust proxy', 2);
  });

  it('fails the boot on a malformed hop count rather than trusting everything', () => {
    process.env.TRUST_PROXY_HOPS = 'true';
    const fake = fakeApp();
    expect(() => configureApp(fake.app, { allowSwaggerExport: true })).toThrow(
      'TRUST_PROXY_HOPS must be an integer from 0 to 10',
    );
    expect(fake.trustProxySet).not.toHaveBeenCalled();
  });
});
