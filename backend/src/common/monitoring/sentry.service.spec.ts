import { Test, TestingModule } from '@nestjs/testing';
import { SentryService } from './sentry.service';

describe('SentryService', () => {
  let service: SentryService;

  beforeEach(async () => {
    // Ensure Sentry doesn't actually initialize
    delete process.env.SENTRY_DSN;

    const module: TestingModule = await Test.createTestingModule({
      providers: [SentryService],
    }).compile();

    service = module.get<SentryService>(SentryService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('init', () => {
    it('should not initialize sentry when DSN is not configured', async () => {
      delete process.env.SENTRY_DSN;

      await service.init();

      // Service should not crash and sentry should remain null
      expect((service as any).initialised).toBe(false);
    });

    it('should not initialize sentry when DSN is placeholder', async () => {
      process.env.SENTRY_DSN = 'https://your-sentry-dsn';

      await service.init();

      expect((service as any).initialised).toBe(false);
      delete process.env.SENTRY_DSN;
    });
  });
});
