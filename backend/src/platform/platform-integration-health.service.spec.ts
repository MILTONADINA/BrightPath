import { Test, TestingModule } from '@nestjs/testing';
import { PlatformIntegrationHealthService } from './platform-integration-health.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PlatformIntegrationHealthService', () => {
  let service: PlatformIntegrationHealthService;
  const mockPrisma = { $queryRaw: jest.fn() };
  const originalEnv = { ...process.env };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformIntegrationHealthService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(PlatformIntegrationHealthService);
    jest.clearAllMocks();
    delete process.env.RESEND_API_KEY;
    delete process.env.AFRICASTALKING_API_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('reports supabase operational on a successful DB probe', async () => {
    mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    const health = await service.getHealth();
    const db = health.find((h) => h.id === 'supabase');
    expect(db?.status).toBe('operational');
    expect(db?.configured).toBe(true);
    expect(db?.response_time_ms).not.toBeNull();
  });

  it('reports supabase down when the DB probe throws', async () => {
    mockPrisma.$queryRaw.mockRejectedValue(new Error('connection refused'));
    const health = await service.getHealth();
    const db = health.find((h) => h.id === 'supabase');
    expect(db?.status).toBe('down');
    expect(db?.last_error).toContain('connection refused');
  });

  it('reports providers as not_configured when credentials are absent', async () => {
    mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    const health = await service.getHealth();
    expect(health.find((h) => h.id === 'resend')?.status).toBe(
      'not_configured',
    );
    expect(health.find((h) => h.id === 'africas-talking')?.status).toBe(
      'not_configured',
    );
  });

  it('reports providers operational when credentials are present', async () => {
    mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    process.env.RESEND_API_KEY = 're_test';
    process.env.AFRICASTALKING_API_KEY = 'at_test';
    const health = await service.getHealth();
    expect(health.find((h) => h.id === 'resend')?.status).toBe('operational');
    expect(health.find((h) => h.id === 'africas-talking')?.status).toBe(
      'operational',
    );
  });

  it('marks supabase degraded when the DB round-trip exceeds 1000ms', async () => {
    mockPrisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    // First Date.now() = probe start, second = after probe → 1500ms latency.
    const nowSpy = jest
      .spyOn(Date, 'now')
      .mockReturnValueOnce(1_000)
      .mockReturnValueOnce(2_500);
    try {
      const health = await service.getHealth();
      const db = health.find((h) => h.id === 'supabase');
      expect(db?.status).toBe('degraded');
      expect(db?.response_time_ms).toBe(1_500);
    } finally {
      nowSpy.mockRestore();
    }
  });
});
