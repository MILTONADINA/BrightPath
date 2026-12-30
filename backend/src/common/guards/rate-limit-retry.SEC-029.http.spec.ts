/**
 * SEC-029 / SECURITY_SPEC 1.2 / features/README.md convention 7.
 * Real guards and the shipped filter must preserve standard retry instructions.
 * The route fixture terminates anonymously with 401; only counter storage is
 * replaced with deterministic exhausted-window records (no database traffic).
 */
import {
  Controller,
  Get,
  UnauthorizedException,
  type INestApplication,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import {
  getStorageToken,
  ThrottlerModule,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import request = require('supertest');
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { AppThrottlerGuard } from './app-throttler.guard';
import { ReleasePreGateThrottlerGuard } from './release-pregate-throttler.guard';
import { throttlerTiers } from './throttler-tiers.helper';

@Controller('auth/web-session')
class AnonymousStatusController {
  @Get('status')
  status(): never {
    throw new UnauthorizedException();
  }
}

const PATH = '/api/v1/auth/web-session/status';

function exhaustedStorage(blockedTier: string, seconds = 60): ThrottlerStorage {
  return {
    increment: (_key, _ttl, limit, _blockDuration, name) =>
      Promise.resolve({
        totalHits: name === blockedTier ? limit + 1 : 1,
        timeToExpire: 60,
        isBlocked: name === blockedTier,
        timeToBlockExpire: name === blockedTier ? seconds : 0,
      }),
  };
}

async function buildThrottleApp(
  guard: typeof AppThrottlerGuard | typeof ReleasePreGateThrottlerGuard,
  storage: ThrottlerStorage,
): Promise<INestApplication> {
  const ref = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot(throttlerTiers({}))],
    controllers: [AnonymousStatusController],
    providers: [
      { provide: APP_GUARD, useClass: guard },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
    ],
  })
    .overrideProvider(getStorageToken())
    .useValue(storage)
    .compile();
  const app = ref.createNestApplication({ logger: false });
  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}

function assertRetryContract(res: request.Response): void {
  expect(res.status).toBe(429);
  expect(res.body.error.code).toBe('TOO_MANY_REQUESTS');
  expect(res.body.error.retryability).toBe('after_retry_after');
  expect(res.headers).toEqual(
    expect.objectContaining({
      'retry-after': expect.stringMatching(/^[1-9]\d*$/),
    }),
  );
  expect(res.headers['retry-after']).toMatch(/^[1-9]\d*$/);
  expect(Number(res.headers['retry-after'])).toBeGreaterThanOrEqual(60);
}

describe('SEC-029 throttled HTTP retry contract', () => {
  const original = { ...process.env };
  let app: INestApplication;

  afterEach(async () => {
    await app.close();
    process.env = { ...original };
  });

  it('control: a non-exhausted anonymous request reaches the 401 handler with tier headers', async () => {
    app = await buildThrottleApp(AppThrottlerGuard, exhaustedStorage('none'));
    const res = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    ).get(PATH);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH.SESSION.REQUIRED');
    expect(res.headers['x-ratelimit-limit-short']).toBe('5');
    expect(res.headers['x-ratelimit-limit-medium']).toBe('30');
    expect(res.headers['x-ratelimit-limit-long']).toBe('120');
  });

  it.each(['short', 'medium', 'long'])(
    '[SEC-029] the exhausted %s tier supplies plain Retry-After',
    async (tier) => {
      app = await buildThrottleApp(AppThrottlerGuard, exhaustedStorage(tier));
      const res = await request(
        app.getHttpServer() as Parameters<typeof request>[0],
      ).get(PATH);
      assertRetryContract(res);
      expect(res.headers[`retry-after-${tier}`]).toBe('60');
      if (tier !== 'short') {
        expect(res.headers['x-ratelimit-limit-short']).toBe('5');
      }
      if (tier === 'long') {
        expect(res.headers['x-ratelimit-limit-medium']).toBe('30');
      }
    },
  );

  it('[SEC-029] release pre-gate exhaustion supplies plain Retry-After', async () => {
    process.env.NODE_ENV = 'production';
    app = await buildThrottleApp(
      ReleasePreGateThrottlerGuard,
      exhaustedStorage('release-pregate'),
    );
    const res = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    ).get(PATH);
    assertRetryContract(res);
  });

  it.each(['short', 'medium', 'long', 'release-pregate'])(
    'SEC-029 %s derives changing whole-second delays from the remaining block',
    async (tier) => {
      process.env.NODE_ENV = 'production';
      let seconds = 137.2;
      const storage: ThrottlerStorage = {
        increment: (...args) =>
          exhaustedStorage(tier, seconds).increment(...args),
      };
      app = await buildThrottleApp(
        tier === 'release-pregate'
          ? ReleasePreGateThrottlerGuard
          : AppThrottlerGuard,
        storage,
      );
      for (const [remaining, expected] of [
        [137.2, '138'],
        [73, '73'],
        [1, '1'],
      ]) {
        seconds = Number(remaining);
        const res = await request(
          app.getHttpServer() as Parameters<typeof request>[0],
        ).get(PATH);
        expect(res.status).toBe(429);
        expect(res.headers['retry-after']).toBe(expected);
        expect(res.body.error.retryability).toBe('after_retry_after');
      }
    },
  );

  it('SEC-029 pre-gate count-only exhaustion derives its delay from the remaining window', async () => {
    process.env.NODE_ENV = 'production';
    const storage: ThrottlerStorage = {
      increment: (_key, _ttl, limit) =>
        Promise.resolve({
          totalHits: limit + 1,
          timeToExpire: 83.4,
          isBlocked: false,
          timeToBlockExpire: 0,
        }),
    };
    app = await buildThrottleApp(ReleasePreGateThrottlerGuard, storage);
    const res = await request(
      app.getHttpServer() as Parameters<typeof request>[0],
    ).get(PATH);
    expect(res.status).toBe(429);
    expect(res.headers['retry-after']).toBe('84');
    expect(res.body.error.code).toBe('TOO_MANY_REQUESTS');
  });
});
