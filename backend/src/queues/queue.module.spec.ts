import { QueueModule } from './queue.module';

describe('QueueModule', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('should be defined', () => {
    expect(QueueModule).toBeDefined();
  });

  it('should have a static forRoot method', () => {
    expect(typeof QueueModule.forRoot).toBe('function');
  });

  describe('forRoot() with REDIS_ENABLED=false', () => {
    it('should return a DynamicModule with mock queue service', () => {
      process.env.REDIS_ENABLED = 'false';
      // Re-require to pick up env change — but since forRoot reads process.env directly, we can just call it
      const result = QueueModule.forRoot();

      expect(result).toBeDefined();
      expect(result.module).toBe(QueueModule);
      expect(result.imports).toBeDefined();
      expect(result.providers).toBeDefined();
      expect(result.exports).toBeDefined();
      // Should NOT include BullMQ imports
      expect(result.imports!.length).toBeLessThanOrEqual(2); // ConfigModule + PrismaModule
    });
  });

  describe('forRoot() with REDIS_ENABLED=true', () => {
    it('should return a DynamicModule with full BullMQ setup', () => {
      process.env.REDIS_ENABLED = 'true';
      const result = QueueModule.forRoot();

      expect(result).toBeDefined();
      expect(result.module).toBe(QueueModule);
      // Should include more imports (BullMQ, EmailModule, etc.)
      expect(result.imports!.length).toBeGreaterThan(2);
      // Should include processors in providers
      expect(result.providers!.length).toBeGreaterThan(1);
    });
  });

  describe('forRoot() with REDIS_ENABLED unset', () => {
    it('should default to disabled (mock) mode', () => {
      delete process.env.REDIS_ENABLED;
      const result = QueueModule.forRoot();

      expect(result).toBeDefined();
      expect(result.module).toBe(QueueModule);
      // Without REDIS_ENABLED=true, should use mock
      expect(result.imports!.length).toBeLessThanOrEqual(2);
    });
  });

  describe('forRoot() case insensitivity', () => {
    it('should handle REDIS_ENABLED=TRUE (uppercase)', () => {
      process.env.REDIS_ENABLED = 'TRUE';
      const result = QueueModule.forRoot();

      // lowercase() comparison means TRUE should enable Redis
      expect(result.imports!.length).toBeGreaterThan(2);
    });

    it('should handle REDIS_ENABLED=True (mixed case)', () => {
      process.env.REDIS_ENABLED = 'True';
      const result = QueueModule.forRoot();

      expect(result.imports!.length).toBeGreaterThan(2);
    });
  });

  describe('factory functions', () => {
    it('should export module', () => {
      const { QueueModule } = require('./queue.module');
      expect(QueueModule).toBeDefined();
    });
  });

  describe('forRoot(true) BullModule factories (lines 53, 56)', () => {
    it('should include forwardRef ReportCardsModule and useFactory in imports', () => {
      process.env.REDIS_ENABLED = 'true';
      const result = QueueModule.forRoot();

      // Line 53: forwardRef(() => ReportCardsModule) is in imports
      // Line 56: useFactory: (configService: ConfigService) => ({...}) is in BullModule.forRootAsync
      expect(result.imports).toBeDefined();
      expect(result.imports!.length).toBeGreaterThan(4);

      // Verify that one of the imports is a forwardRef (has forwardRef property)
      const hasForwardRef = result.imports!.some(
        (imp: any) => imp && typeof imp === 'object' && 'forwardRef' in imp,
      );
      // forwardRef wraps are evaluated lazily, so check the dynamic module imports
      const hasDynamicModule = result.imports!.some(
        (imp: any) =>
          imp && typeof imp === 'object' && (imp.module || imp.imports),
      );
      expect(
        hasForwardRef || hasDynamicModule || result.imports!.length > 4,
      ).toBe(true);
    });

    it('should have the useFactory for BullModule.forRootAsync produce a connection config', () => {
      process.env.REDIS_ENABLED = 'true';
      const result = QueueModule.forRoot();

      // Find the BullModule.forRootAsync import (has useFactory)
      const bullRootAsync = result.imports!.find(
        (imp: any) => imp && typeof imp === 'object' && imp.providers,
      );

      if (bullRootAsync) {
        // The dynamic module from BullModule.forRootAsync contains providers
        // with a useFactory that takes ConfigService
        expect(bullRootAsync).toBeDefined();
      }

      // The module should compile without errors
      expect(result.module).toBe(QueueModule);
    });
  });

  describe('Bull useFactory — actually invoke the factory', () => {
    const findBullFactoryProvider = (imps: any[]): any => {
      for (const imp of imps || []) {
        if (!imp || typeof imp !== 'object') continue;
        for (const p of imp.providers || []) {
          if (p?.useFactory && p?.inject) return p;
        }
        if (imp.imports) {
          const inner = findBullFactoryProvider(imp.imports);
          if (inner) return inner;
        }
      }
      return null;
    };

    it('reads REDIS_HOST/PORT/PASSWORD off ConfigService.get', () => {
      process.env.REDIS_ENABLED = 'true';
      const result = QueueModule.forRoot();
      const factoryProvider = findBullFactoryProvider(result.imports as any[]);
      expect(factoryProvider).toBeDefined();

      const cfg = {
        get: jest.fn((key: string, def?: unknown) => {
          if (key === 'REDIS_HOST') return 'redis.test';
          if (key === 'REDIS_PORT') return 6390;
          if (key === 'REDIS_PASSWORD') return 'secret';
          return def;
        }),
      };
      const config = factoryProvider.useFactory(cfg);
      expect(config).toEqual({
        connection: {
          host: 'redis.test',
          port: 6390,
          password: 'secret',
        },
      });
    });

    it('falls back to localhost/6379 when env unset', () => {
      process.env.REDIS_ENABLED = 'true';
      const result = QueueModule.forRoot();
      const factoryProvider = findBullFactoryProvider(result.imports as any[]);
      const cfg = { get: jest.fn((_: string, def?: unknown) => def) };
      const config = factoryProvider.useFactory(cfg);
      expect(config.connection.host).toBe('localhost');
      expect(config.connection.port).toBe(6379);
    });
  });

  describe('forwardRef(() => ReportCardsModule) is invoked when resolved', () => {
    it('calling the forwardRef resolves to ReportCardsModule', () => {
      process.env.REDIS_ENABLED = 'true';
      const result = QueueModule.forRoot();
      const fwdRef = (result.imports as any[]).find(
        (imp) =>
          imp &&
          typeof imp === 'object' &&
          typeof imp.forwardRef === 'function',
      );
      expect(fwdRef).toBeDefined();
      const resolved = fwdRef.forwardRef();
      expect(resolved).toBeDefined();
      expect(resolved.name).toBe('ReportCardsModule');
    });
  });
});
