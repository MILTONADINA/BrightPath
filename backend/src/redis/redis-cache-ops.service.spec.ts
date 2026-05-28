import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';

// Capture the most-recent Redis instance so we can drive the client mocks.
type CallbackMap = Record<string, (...args: unknown[]) => unknown>;
const redisInstances: Array<{
  on: jest.Mock;
  cbs: CallbackMap;
  instance: any;
}> = [];
const RedisCtor = jest.fn();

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
    connect = jest.fn(() => Promise.resolve(undefined));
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

describe('RedisCacheOpsService', () => {
  // Use require so the ioredis mock above takes effect.
  const { RedisCacheService } = require('./redis-cache.service');
  const { RedisCacheOpsService } = require('./redis-cache-ops.service');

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
        RedisCacheOpsService,
        { provide: ConfigService, useValue: config },
      ],
    }).compile();
    return {
      cache: module.get(RedisCacheService),
      ops: module.get(RedisCacheOpsService),
    };
  }

  beforeEach(() => {
    redisInstances.length = 0;
    RedisCtor.mockClear();
  });

  describe('operations (with mocked client)', () => {
    let cache: any;
    let ops: any;
    let client: any;

    beforeEach(async () => {
      ({ cache, ops } = await build(buildConfig({ REDIS_ENABLED: 'true' })));
      cache.onModuleInit();
      client = redisInstances[0].instance;
    });

    describe('set', () => {
      it('uses setex when ttlSeconds is provided', async () => {
        await ops.set('k', { x: 1 }, 60);
        expect(client.setex).toHaveBeenCalledWith(
          'k',
          60,
          JSON.stringify({ x: 1 }),
        );
      });

      it('uses set without TTL otherwise', async () => {
        await ops.set('k', { x: 1 });
        expect(client.set).toHaveBeenCalledWith('k', JSON.stringify({ x: 1 }));
      });

      it('no-ops when no client', async () => {
        (cache as any).client = null;
        await expect(ops.set('k', 'v')).resolves.toBeUndefined();
      });
    });

    describe('get', () => {
      it('parses JSON value', async () => {
        client.get.mockResolvedValue(JSON.stringify({ id: 1 }));
        const v = await ops.get('k');
        expect(v).toEqual({ id: 1 });
      });

      it('returns string when JSON parse fails', async () => {
        client.get.mockResolvedValue('not-json');
        const v = await ops.get('k');
        expect(v).toBe('not-json');
      });

      it('returns null on missing key', async () => {
        client.get.mockResolvedValue(null);
        expect(await ops.get('k')).toBeNull();
      });

      it('returns null when no client', async () => {
        (cache as any).client = null;
        expect(await ops.get('k')).toBeNull();
      });
    });

    describe('del / delPattern', () => {
      it('del calls client.del', async () => {
        await ops.del('k');
        expect(client.del).toHaveBeenCalledWith('k');
      });

      it('del no-ops without client', async () => {
        (cache as any).client = null;
        await expect(ops.del('k')).resolves.toBeUndefined();
      });

      it('delPattern deletes matching keys when found', async () => {
        client.keys.mockResolvedValue(['a:1', 'a:2']);
        await ops.delPattern('a:*');
        expect(client.del).toHaveBeenCalledWith('a:1', 'a:2');
      });

      it('delPattern skips del when no matches', async () => {
        client.keys.mockResolvedValue([]);
        await ops.delPattern('miss:*');
        expect(client.del).not.toHaveBeenCalled();
      });

      it('delPattern no-ops without client', async () => {
        (cache as any).client = null;
        await expect(ops.delPattern('a:*')).resolves.toBeUndefined();
      });
    });

    describe('exists', () => {
      it('returns true when key exists', async () => {
        client.exists.mockResolvedValue(1);
        expect(await ops.exists('k')).toBe(true);
      });

      it('returns false when key missing', async () => {
        client.exists.mockResolvedValue(0);
        expect(await ops.exists('k')).toBe(false);
      });

      it('returns false without client', async () => {
        (cache as any).client = null;
        expect(await ops.exists('k')).toBe(false);
      });
    });

    describe('expire / ttl', () => {
      it('expire calls client.expire with seconds', async () => {
        await ops.expire('k', 60);
        expect(client.expire).toHaveBeenCalledWith('k', 60);
      });

      it('expire no-ops without client', async () => {
        (cache as any).client = null;
        await expect(ops.expire('k', 60)).resolves.toBeUndefined();
      });

      it('ttl returns seconds from client', async () => {
        client.ttl.mockResolvedValue(42);
        expect(await ops.ttl('k')).toBe(42);
      });

      it('ttl returns -1 without client', async () => {
        (cache as any).client = null;
        expect(await ops.ttl('k')).toBe(-1);
      });
    });

    describe('rate limiting', () => {
      it('incrementRateLimit sets expire on first call', async () => {
        client.incr.mockResolvedValue(1);
        await ops.incrementRateLimit('rl', 60);
        expect(client.expire).toHaveBeenCalledWith('rl', 60);
      });

      it('incrementRateLimit skips expire on subsequent calls', async () => {
        client.incr.mockResolvedValue(2);
        await ops.incrementRateLimit('rl', 60);
        expect(client.expire).not.toHaveBeenCalled();
      });

      it('incrementRateLimit returns 1 without client', async () => {
        (cache as any).client = null;
        expect(await ops.incrementRateLimit('rl', 60)).toBe(1);
      });

      it('checkRateLimit allows when current <= max', async () => {
        client.incr.mockResolvedValue(5);
        const r = await ops.checkRateLimit('user-1', 10, 60);
        expect(r.allowed).toBe(true);
        expect(r.current).toBe(5);
        expect(r.remaining).toBe(5);
      });

      it('checkRateLimit blocks when current > max', async () => {
        client.incr.mockResolvedValue(11);
        const r = await ops.checkRateLimit('user-1', 10, 60);
        expect(r.allowed).toBe(false);
        expect(r.remaining).toBe(0);
      });
    });

    describe('healthCheck', () => {
      it('returns true on PONG', async () => {
        client.ping.mockResolvedValue('PONG');
        expect(await ops.healthCheck()).toBe(true);
      });

      it('returns false on non-PONG response', async () => {
        client.ping.mockResolvedValue('FAIL');
        expect(await ops.healthCheck()).toBe(false);
      });

      it('returns false when ping throws', async () => {
        client.ping.mockRejectedValue(new Error('disconnected'));
        expect(await ops.healthCheck()).toBe(false);
      });

      it('returns false without client', async () => {
        (cache as any).client = null;
        expect(await ops.healthCheck()).toBe(false);
      });
    });

    describe('getInfo', () => {
      it('returns the info string from Redis', async () => {
        client.info.mockResolvedValue('redis_version: 8.0');
        expect(await ops.getInfo()).toBe('redis_version: 8.0');
      });

      it('returns "Redis disabled" when no client', async () => {
        (cache as any).client = null;
        expect(await ops.getInfo()).toBe('Redis disabled');
      });
    });
  });
});
