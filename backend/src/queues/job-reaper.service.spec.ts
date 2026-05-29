import { Test, TestingModule } from '@nestjs/testing';
import { JobReaperService } from './job-reaper.service';
import { PrismaService } from '../prisma/prisma.service';

describe('JobReaperService', () => {
  let service: JobReaperService;
  const executeRaw = jest.fn();
  const mockPrisma = { $executeRaw: executeRaw };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JobReaperService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<JobReaperService>(JobReaperService);
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  it('issues one set-based UPDATE and returns the reclaimed count', async () => {
    executeRaw.mockResolvedValue(3);
    const reclaimed = await service.reclaimOrphaned();
    expect(executeRaw).toHaveBeenCalledTimes(1);
    expect(reclaimed).toBe(3);
  });

  it('returns 0 when there are no orphaned jobs (no warn branch)', async () => {
    executeRaw.mockResolvedValue(0);
    const reclaimed = await service.reclaimOrphaned();
    expect(reclaimed).toBe(0);
  });

  it('passes a cutoff ~15 minutes in the past as the query parameter', async () => {
    executeRaw.mockResolvedValue(0);
    const before = Date.now();
    await service.reclaimOrphaned();

    // Prisma.sql`…${cutoff}…` → the Sql object carries the cutoff Date in values.
    const sql = executeRaw.mock.calls[0][0] as { values: unknown[] };
    const cutoff = sql.values[0] as Date;
    const ageMs = before - cutoff.getTime();
    expect(ageMs).toBeGreaterThanOrEqual(15 * 60 * 1000 - 2000);
    expect(ageMs).toBeLessThanOrEqual(15 * 60 * 1000 + 2000);
  });
});
