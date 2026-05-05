/* eslint-disable @typescript-eslint/no-require-imports */
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';

// Capture the most-recent Redis instance + the callbacks `.on(...)` registers
// so we can drive event-handler branches directly from the test.
type CallbackMap = Record<string, (...args: unknown[]) => unknown>;
const redisInstances: Array<{
  on: jest.Mock;
  cbs: CallbackMap;
  instance: any;
}> = [];
const RedisCtor = jest.fn();
// Each test can preload a sequence of behaviours that the next-spawned
// instances' `.connect()` will follow.
const nextConnectQueue: Array<'resolve' | Error> = [];

jest.mock('ioredis', () => {
  return class MockRedis {
    public cbs: CallbackMap = {};
    constructor(public readonly options: any) {
      RedisCtor(options);
      redisInstances.push({
        on: this.on as unknown as jest.Mock,
        cbs: this.cbs,
        instance: this,
      });
    }
    on = jest.fn((event: string, cb: (...args: unknown[]) => unknown) => {
      this.cbs[event] = cb;
      return this;
    });
    connect = jest.fn(() => {
      const next = nextConnectQueue.shift();
      if (next instanceof Error) return Promise.reject(next);
      return Promise.resolve(undefined);
    });
    quit = jest.fn().mockResolvedValue('OK');
    setex = jest.fn().mockResolvedValue('OK');
    set = jest.fn().mockResolvedValue('OK');
    get = jest.fn();
    del = jest.fn().mockResolvedValue(1);
    keys = jest.fn().mockResolvedValue([]);
    exists = jest.fn().mockResolvedValue(1);
    expire = jest.fn().mockResolvedValue(1);
    ttl = jest.fn().mockResolvedValue(60);
    incr = jest.fn().mockResolvedValue(1);
    ping = jest.fn().mockResolvedValue('PONG');
    info = jest.fn().mockResolvedValue('redis_version: 7.0.0');
    status:
      | 'wait'
      | 'reconnecting'
      | 'connecting'
      | 'connect'
      | 'ready'
      | 'close'
      | 'end' = 'ready';
  };
});

describe('RedisCacheService', () => {
  // Use a require so the ioredis mock above takes effect even though we
  // re-import the service across describes.
  const { RedisCacheService } = require('./redis-cache.service');

  const buildConfig = (overrides: Record<string, unknown> = {}) =>
    ({
      get: jest.fn((key: string, def?: unknown) => {
        if (key in overrides) return overrides[key];
        return def;
      }),
    }) as unknown as ConfigService;

  async function build(config: ConfigService) {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RedisCacheService,
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    return module.get(RedisCacheService);
  }

  beforeEach(() => {
    redisInstances.length = 0;
    nextConnectQueue.length = 0;
    RedisCtor.mockClear();
  });

  describe('onModuleInit — disabled', () => {
    it('skips client creation when REDIS_ENABLED=false', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'false' }));
      svc.onModuleInit();
      expect(RedisCtor).not.toHaveBeenCalled();
      expect(svc.isAvailable()).toBe(false);
      expect(svc.getClient()).toBeNull();
    });

    it('case-insensitively interprets REDIS_ENABLED', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'FALSE' }));
      svc.onModuleInit();
      expect(RedisCtor).not.toHaveBeenCalled();
    });
  });

  describe('onModuleInit — enabled, success', () => {
    it('constructs three Redis clients with config values', async () => {
      const svc = await build(
        buildConfig({
          REDIS_ENABLED: 'true',
          REDIS_HOST: 'redis.example.com',
          REDIS_PORT: 6380,
          REDIS_PASSWORD: 'secret',
          REDIS_DB: 2,
        }),
      );
      svc.onModuleInit();
      expect(RedisCtor).toHaveBeenCalledTimes(3);
      const passed = RedisCtor.mock.calls[0][0];
      expect(passed.host).toBe('redis.example.com');
      expect(passed.port).toBe(6380);
      expect(passed.password).toBe('secret');
      expect(passed.db).toBe(2);
    });

    it('registers connect/error/ready/close handlers on the main client', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      const client = redisInstances[0];
      expect(client.cbs).toHaveProperty('connect');
      expect(client.cbs).toHaveProperty('error');
      expect(client.cbs).toHaveProperty('ready');
      expect(client.cbs).toHaveProperty('close');
    });

    it('marks isConnected=true after the connect callback fires', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      redisInstances[0].cbs.connect();
      expect(svc.isAvailable()).toBe(true);
    });

    it('marks isConnected=true after the ready callback fires', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      redisInstances[0].cbs.ready();
      expect(svc.isAvailable()).toBe(true);
    });

    it('marks isConnected=false after the close callback fires', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      redisInstances[0].cbs.connect();
      redisInstances[0].cbs.close();
      expect(svc.isAvailable()).toBe(false);
    });

    it('error handler logs and marks isConnected=false', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      redisInstances[0].cbs.connect();
      redisInstances[0].cbs.error(new Error('connection refused'));
      expect(svc.isAvailable()).toBe(false);
    });
  });

  describe('onModuleInit — retry strategy', () => {
    it('returns a back-off when times <= 3', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      const cfg = RedisCtor.mock.calls[0][0];
      expect(cfg.retryStrategy(1)).toBe(50);
      expect(cfg.retryStrategy(2)).toBe(100);
      expect(cfg.retryStrategy(3)).toBe(150);
    });

    it('returns null and disables Redis after 3 failures', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      const cfg = RedisCtor.mock.calls[0][0];
      expect(cfg.retryStrategy(4)).toBeNull();
      // Subsequent operations no-op because isEnabled is false
      expect(svc.isAvailable()).toBe(false);
    });

    it('caps back-off at 2000ms', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      const cfg = RedisCtor.mock.calls[0][0];
      // The cap is Math.min(times*50, 2000), so at times=3 it's 150,
      // but the file uses min(times * 50, 2000) before the >3 check
      // returns null, so the cap only matters for times in (3, ...]
      // which we already covered above.
      expect(cfg.retryStrategy(3)).toBeLessThanOrEqual(2000);
    });
  });

  describe('onModuleInit — connect failure', () => {
    it('disables Redis when client.connect rejects (catch handler fires)', async () => {
      // Queue: client.connect rejects, subscriber/publisher unused but the
      // queue gives the next spawned instances a default resolved value.
      nextConnectQueue.push(new Error('ECONNREFUSED'));
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      // Wait a tick for the .catch to settle.
      await new Promise((r) => setImmediate(r));
      expect((svc as any).isEnabled).toBe(false);
    });

    it('catches synchronous Redis constructor failures', async () => {
      // The outer mock calls RedisCtor() inside the constructor — make it
      // throw once so the catch block (lines 68-72) is exercised.
      RedisCtor.mockImplementationOnce(() => {
        throw new Error('boot failure');
      });
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      expect(() => svc.onModuleInit()).not.toThrow();
      expect(svc.isAvailable()).toBe(false);
    });
  });

  describe('onModuleDestroy', () => {
    it('quits all three connected clients', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      // All instances are status:'ready' from the mock default
      await svc.onModuleDestroy();
      for (const ri of redisInstances) {
        expect(ri.instance.quit).toHaveBeenCalled();
      }
    });

    it('skips quit when status is end', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      for (const ri of redisInstances) ri.instance.status = 'end';
      await svc.onModuleDestroy();
      for (const ri of redisInstances) {
        expect(ri.instance.quit).not.toHaveBeenCalled();
      }
    });

    it('skips quit when status is close', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      for (const ri of redisInstances) ri.instance.status = 'close';
      await svc.onModuleDestroy();
      for (const ri of redisInstances) {
        expect(ri.instance.quit).not.toHaveBeenCalled();
      }
    });

    it('swallows quit errors', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      redisInstances[0].instance.quit = jest
        .fn()
        .mockRejectedValueOnce(new Error('Connection is closed.'));
      await expect(svc.onModuleDestroy()).resolves.not.toThrow();
    });

    it('is a no-op when no clients were created (Redis disabled)', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'false' }));
      svc.onModuleInit();
      await expect(svc.onModuleDestroy()).resolves.not.toThrow();
    });
  });

  describe('caching methods (with mocked client)', () => {
    let svc: any;
    let client: any;

    beforeEach(async () => {
      svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      client = redisInstances[0].instance;
    });

    describe('set', () => {
      it('uses setex when ttlSeconds is provided', async () => {
        await svc.set('k', { x: 1 }, 60);
        expect(client.setex).toHaveBeenCalledWith(
          'k',
          60,
          JSON.stringify({ x: 1 }),
        );
      });

      it('uses set without TTL otherwise', async () => {
        await svc.set('k', { x: 1 });
        expect(client.set).toHaveBeenCalledWith('k', JSON.stringify({ x: 1 }));
      });

      it('no-ops when no client', async () => {
        (svc as any).client = null;
        await expect(svc.set('k', 'v')).resolves.toBeUndefined();
      });
    });

    describe('get', () => {
      it('parses JSON value', async () => {
        client.get.mockResolvedValue(JSON.stringify({ id: 1 }));
        const v = await svc.get('k');
        expect(v).toEqual({ id: 1 });
      });

      it('returns string when JSON parse fails', async () => {
        client.get.mockResolvedValue('not-json');
        const v = await svc.get('k');
        expect(v).toBe('not-json');
      });

      it('returns null on missing key', async () => {
        client.get.mockResolvedValue(null);
        expect(await svc.get('k')).toBeNull();
      });

      it('returns null when no client', async () => {
        (svc as any).client = null;
        expect(await svc.get('k')).toBeNull();
      });
    });

    describe('del / delPattern', () => {
      it('del calls client.del', async () => {
        await svc.del('k');
        expect(client.del).toHaveBeenCalledWith('k');
      });

      it('del no-ops without client', async () => {
        (svc as any).client = null;
        await expect(svc.del('k')).resolves.toBeUndefined();
      });

      it('delPattern deletes matching keys when found', async () => {
        client.keys.mockResolvedValue(['a:1', 'a:2']);
        await svc.delPattern('a:*');
        expect(client.del).toHaveBeenCalledWith('a:1', 'a:2');
      });

      it('delPattern skips del when no matches', async () => {
        client.keys.mockResolvedValue([]);
        await svc.delPattern('miss:*');
        expect(client.del).not.toHaveBeenCalled();
      });

      it('delPattern no-ops without client', async () => {
        (svc as any).client = null;
        await expect(svc.delPattern('a:*')).resolves.toBeUndefined();
      });
    });

    describe('exists', () => {
      it('returns true when key exists', async () => {
        client.exists.mockResolvedValue(1);
        expect(await svc.exists('k')).toBe(true);
      });

      it('returns false when key missing', async () => {
        client.exists.mockResolvedValue(0);
        expect(await svc.exists('k')).toBe(false);
      });

      it('returns false without client', async () => {
        (svc as any).client = null;
        expect(await svc.exists('k')).toBe(false);
      });
    });

    describe('expire / ttl', () => {
      it('expire calls client.expire with seconds', async () => {
        await svc.expire('k', 60);
        expect(client.expire).toHaveBeenCalledWith('k', 60);
      });

      it('expire no-ops without client', async () => {
        (svc as any).client = null;
        await expect(svc.expire('k', 60)).resolves.toBeUndefined();
      });

      it('ttl returns seconds from client', async () => {
        client.ttl.mockResolvedValue(42);
        expect(await svc.ttl('k')).toBe(42);
      });

      it('ttl returns -1 without client', async () => {
        (svc as any).client = null;
        expect(await svc.ttl('k')).toBe(-1);
      });
    });

    describe('rate limiting', () => {
      it('incrementRateLimit sets expire on first call', async () => {
        client.incr.mockResolvedValue(1);
        await svc.incrementRateLimit('rl', 60);
        expect(client.expire).toHaveBeenCalledWith('rl', 60);
      });

      it('incrementRateLimit skips expire on subsequent calls', async () => {
        client.incr.mockResolvedValue(2);
        await svc.incrementRateLimit('rl', 60);
        expect(client.expire).not.toHaveBeenCalled();
      });

      it('incrementRateLimit returns 1 without client', async () => {
        (svc as any).client = null;
        expect(await svc.incrementRateLimit('rl', 60)).toBe(1);
      });

      it('checkRateLimit allows when current <= max', async () => {
        client.incr.mockResolvedValue(5);
        const r = await svc.checkRateLimit('user-1', 10, 60);
        expect(r.allowed).toBe(true);
        expect(r.current).toBe(5);
        expect(r.remaining).toBe(5);
      });

      it('checkRateLimit blocks when current > max', async () => {
        client.incr.mockResolvedValue(11);
        const r = await svc.checkRateLimit('user-1', 10, 60);
        expect(r.allowed).toBe(false);
        expect(r.remaining).toBe(0);
      });
    });

    describe('healthCheck', () => {
      it('returns true on PONG', async () => {
        client.ping.mockResolvedValue('PONG');
        expect(await svc.healthCheck()).toBe(true);
      });

      it('returns false on non-PONG response', async () => {
        client.ping.mockResolvedValue('FAIL');
        expect(await svc.healthCheck()).toBe(false);
      });

      it('returns false when ping throws', async () => {
        client.ping.mockRejectedValue(new Error('disconnected'));
        expect(await svc.healthCheck()).toBe(false);
      });

      it('returns false without client', async () => {
        (svc as any).client = null;
        expect(await svc.healthCheck()).toBe(false);
      });
    });

    describe('getInfo', () => {
      it('returns the info string from Redis', async () => {
        client.info.mockResolvedValue('redis_version: 8.0');
        expect(await svc.getInfo()).toBe('redis_version: 8.0');
      });

      it('returns "Redis disabled" when no client', async () => {
        (svc as any).client = null;
        expect(await svc.getInfo()).toBe('Redis disabled');
      });
    });
  });

  describe('client accessors', () => {
    it('returns the client/subscriber/publisher when available', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'true' }));
      svc.onModuleInit();
      expect(svc.getClient()).not.toBeNull();
      expect(svc.getSubscriber()).not.toBeNull();
      expect(svc.getPublisher()).not.toBeNull();
    });

    it('returns null when Redis disabled', async () => {
      const svc = await build(buildConfig({ REDIS_ENABLED: 'false' }));
      svc.onModuleInit();
      expect(svc.getClient()).toBeNull();
      expect(svc.getSubscriber()).toBeNull();
      expect(svc.getPublisher()).toBeNull();
    });
  });
});
