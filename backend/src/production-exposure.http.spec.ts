import fs from 'node:fs';
import request from 'supertest';
import { Test } from '@nestjs/testing';
import { type INestApplication } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import passport from 'passport';
import { configureApp } from './app-setup';
import { HealthController } from './common/health.controller';
import { PrismaService } from './prisma/prisma.service';
import { CacheService } from './cache/cache.service';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

const ORIGINAL_ENV = process.env;

describe('SEC-051 production documentation and diagnostic exposure over HTTP', () => {
  let app: INestApplication | undefined;
  const database = jest.fn().mockResolvedValue([{ ok: 1 }]);
  beforeAll(() => {
    passport.use(
      'jwt',
      new Strategy(
        {
          jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
          secretOrKey: 'disposable-test-only',
        },
        (_payload, done) => done(null, { sub: 'fixture' }),
      ),
    );
  });
  beforeEach(() => {
    process.env = { ...ORIGINAL_ENV, NODE_ENV: 'production' };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    delete process.env.SWAGGER_EXPORT;
    jest.clearAllMocks();
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
    jest.restoreAllMocks();
    process.env = ORIGINAL_ENV;
  });
  afterAll(() => passport.unuse('jwt'));

  async function boot(exportMode = false) {
    const module = await Test.createTestingModule({
      imports: [PassportModule],
      controllers: [HealthController],
      providers: [
        { provide: PrismaService, useValue: { $queryRaw: database } },
        { provide: CacheService, useValue: { isAvailable: () => true } },
      ],
    }).compile();
    app = module.createNestApplication();
    configureApp(app, { skipCors: true, allowSwaggerExport: exportMode });
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
    return app;
  }

  for (const env of ['production', 'staging', '', 'Production']) {
    it(`does not register docs or the contract in environment ${JSON.stringify(env)}`, async () => {
      process.env.NODE_ENV = env;
      const server = await boot();
      for (const path of [
        '/api/docs/',
        '/api/docs-json',
        '/api/docs-yaml',
        '/api/docs/swagger-ui-init.js',
      ]) {
        await request(server.getHttpServer()).get(path).expect(404);
      }
      expect(database).not.toHaveBeenCalled();
    });
  }
  it('file export never mounts a production HTTP documentation backdoor', async () => {
    process.env.SWAGGER_EXPORT = 'true';
    const write = jest
      .spyOn(fs, 'writeFileSync')
      .mockImplementation(() => undefined);
    const server = await boot(true);
    expect(write).toHaveBeenCalledWith(
      './openapi.json',
      expect.stringContaining('"openapi"'),
    );
    await request(server.getHttpServer()).get('/api/docs-json').expect(404);
    await request(server.getHttpServer()).get('/api/docs/').expect(404);
  });
  it('keeps development docs available without advertising a production server', async () => {
    process.env.NODE_ENV = 'development';
    const server = await boot();
    await request(server.getHttpServer()).get('/api/docs/').expect(200);
    const contract = await request(server.getHttpServer())
      .get('/api/docs-json')
      .expect(200);
    expect(contract.body.servers).toEqual([
      { url: 'http://localhost:3000', description: 'Local development' },
    ]);
  });
  it('keeps minimal liveness public without invoking component probes', async () => {
    const server = await boot();
    const health = await request(server.getHttpServer())
      .get('/api/v1/health')
      .expect(200);
    expect(health.body).toEqual({
      status: 'ok',
      timestamp: expect.any(String),
    });
    expect(database).not.toHaveBeenCalled();
  });
});
