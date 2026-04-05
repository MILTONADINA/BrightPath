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

  describe('factory functions', () => { it('should export module', () => { const { QueueModule } = require('./queue.module'); expect(QueueModule).toBeDefined(); }); });

});
