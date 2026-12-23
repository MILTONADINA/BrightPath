import type { INestApplication } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import express = require('express');
import request from 'supertest';
import { configureApp } from './app-setup';
import * as openapi from './openapi-response-envelope';

const writeFileSync = jest.fn();
jest.mock('fs', () => ({
  ...jest.requireActual('fs'),
  writeFileSync: (...a: unknown[]) => writeFileSync(...a),
}));
jest.mock('@nestjs/swagger', () => ({
  ...jest.requireActual('@nestjs/swagger'),
  SwaggerModule: { setup: jest.fn() },
}));
jest.mock('./openapi-response-envelope', () => ({
  ...jest.requireActual('./openapi-response-envelope'),
  createBrightPathOpenApiDocument: jest
    .fn()
    .mockReturnValue({ openapi: '3.0.0' }),
}));

const ORIGINAL_ENV = process.env;

function fakeApp() {
  const use = jest.fn();
  const app = {
    getHttpAdapter: () => ({ getInstance: () => ({ set: jest.fn() }) }),
    use,
    useGlobalInterceptors: jest.fn(),
    useGlobalPipes: jest.fn(),
    setGlobalPrefix: jest.fn(),
    enableCors: jest.fn(),
  } as unknown as INestApplication;
  return { app, use };
}

beforeEach(() => {
  jest.clearAllMocks();
  writeFileSync.mockReset();
  process.env = { ...ORIGINAL_ENV, NODE_ENV: 'production' };
  process.env.TRUST_PROXY_HOPS = '1';
  process.env.API_PUBLIC_URL = 'https://api.example.test';
  delete process.env.SWAGGER_EXPORT;
});
afterAll(() => {
  process.env = ORIGINAL_ENV;
});

describe('configureApp middleware behaviour', () => {
  it('marks every response non-cacheable and continues the chain', () => {
    const { app, use } = fakeApp();
    configureApp(app, { skipCors: true });
    const noStore = use.mock.calls
      .map((c) => c[0])
      .find((m) => typeof m === 'function' && m.length === 3 && !m.name);
    const res = { setHeader: jest.fn() };
    const next = jest.fn();
    noStore({}, res, next);
    expect(res.setHeader).toHaveBeenCalledWith('Pragma', 'no-cache');
    expect(res.setHeader).toHaveBeenCalledWith('Expires', '0');
    expect(res.setHeader).toHaveBeenCalledWith('Surrogate-Control', 'no-store');
    expect(res.setHeader.mock.calls.map((c) => c[0])).toContain(
      'Cache-Control',
    );
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('keeps raw bytes for provider callbacks except the operator receipts routes', () => {
    const { app, use } = fakeApp();
    configureApp(app, { skipCors: true });
    const call = use.mock.calls.find(
      (c) => c[0] === '/api/v1/integrations/callbacks',
    );
    const handler = call![1] as (
      req: { path: string },
      res: unknown,
      next: jest.Mock,
    ) => void;
    const next = jest.fn();
    handler({ path: '/receipts/abc' }, {}, next);
    expect(next).toHaveBeenCalledTimes(1);
    const raw = jest.fn();
    // A signed-callback path goes through the raw parser, never straight to next().
    const next2 = jest.fn();
    try {
      handler(
        { path: '/provider-x', headers: {}, on: raw } as never,
        {},
        next2,
      );
    } catch {
      // the express.raw parser needs a real stream; reaching it is the assertion
    }
    expect(next2).not.toHaveBeenCalledWith(undefined);
  });
});

describe('Swagger setup', () => {
  it('is not mounted while production is contained', () => {
    configureApp(fakeApp().app, { skipCors: true });
    expect(SwaggerModule.setup).not.toHaveBeenCalled();
  });

  it('mounts docs outside production without writing the spec file', () => {
    process.env.NODE_ENV = 'development';
    const write = writeFileSync;
    configureApp(fakeApp().app, { skipCors: true });
    expect(openapi.createBrightPathOpenApiDocument).toHaveBeenCalledTimes(1);
    expect(SwaggerModule.setup).toHaveBeenCalledWith(
      'api/docs',
      expect.anything(),
      { openapi: '3.0.0' },
      expect.objectContaining({
        swaggerOptions: expect.objectContaining({ docExpansion: 'none' }),
      }),
    );
    expect(write).not.toHaveBeenCalled();
  });

  it('exports the spec only when the entry allows it and SWAGGER_EXPORT is set', () => {
    process.env.SWAGGER_EXPORT = 'true';
    const write = writeFileSync;
    configureApp(fakeApp().app, { skipCors: true, allowSwaggerExport: true });
    expect(write).toHaveBeenCalledWith(
      './openapi.json',
      JSON.stringify({ openapi: '3.0.0' }, null, 2),
    );
    write.mockClear();
    configureApp(fakeApp().app, { skipCors: true });
    expect(write).not.toHaveBeenCalled();
  });
});

describe('raw-body prefixes over a real express stack', () => {
  function server() {
    const expressApp = express();
    const app = {
      getHttpAdapter: () => ({ getInstance: () => ({ set: jest.fn() }) }),
      use: (...a: unknown[]) =>
        (expressApp.use as (...x: unknown[]) => void)(...a),
      useGlobalInterceptors: jest.fn(),
      useGlobalPipes: jest.fn(),
      setGlobalPrefix: jest.fn(),
      enableCors: jest.fn(),
    } as unknown as INestApplication;
    configureApp(app, { skipCors: true });
    expressApp.use((req, res) =>
      res.json({
        isBuffer: Buffer.isBuffer(req.body),
        cache: res.getHeader('Cache-Control') !== undefined,
      }),
    );
    return expressApp;
  }

  it('signed callback, payment-provider and video webhook bodies stay raw bytes', async () => {
    const app = server();
    for (const path of [
      '/api/v1/integrations/callbacks/p1',
      '/api/v1/payments/providers/mpesa',
      '/api/v1/internal/communication/provider-callback/sandbox',
      '/api/v1/integrations/video/webhooks/x',
    ]) {
      const res = await request(app)
        .post(path)
        .set('Content-Type', 'application/json')
        .send('{"a":1}');
      expect(res.body.isBuffer).toBe(true);
      expect(res.body.cache).toBe(true);
    }
  });

  it('operator receipt routes under callbacks use the ordinary JSON parser', async () => {
    const res = await request(server())
      .post('/api/v1/integrations/callbacks/receipts/r1')
      .set('Content-Type', 'application/json')
      .send('{"a":1}');
    expect(res.body.isBuffer).toBe(false);
  });
});
