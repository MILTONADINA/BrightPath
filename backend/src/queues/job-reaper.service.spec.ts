import { Test, TestingModule } from '@nestjs/testing';
import { JobReaperService } from './job-reaper.service';
import { PrismaService } from '../prisma/prisma.service';
import { SentryService } from '../common/monitoring/sentry.service';

describe('JobReaperService', () => {
  let service: JobReaperService;
  const queryRaw = jest.fn();
  const mockPrisma = { $queryRaw: queryRaw };
  const captureException = jest.fn();
  const mockSentry = { captureException };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JobReaperService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: SentryService, useValue: mockSentry },
      ],
    }).compile();
    service = module.get<JobReaperService>(JobReaperService);
  });

  const row = (over: Record<string, unknown> = {}) => ({
    id: 'j1',
    queue: 'imports',
    name: 'student-import',
    payload: { id: 's1' },
    attempts: 1,
    tenant_id: 't1',
    last_error: null,
    status: 'failed',
    ...over,
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  it('reclaims via one UPDATE...RETURNING and returns the reclaimed count', async () => {
    queryRaw.mockResolvedValue([row(), row({ id: 'j2', status: 'pending' })]);
    const reclaimed = await service.reclaimOrphaned();
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(reclaimed).toBe(2);
    const sql = queryRaw.mock.calls[0][0] as { strings: string[] };
    expect(sql.strings.join('')).toContain("WHERE status = 'processing'");
    expect(sql.strings.join('')).not.toContain("status = 'dispatching'");
  });

  it('returns 0 and raises no alert when there are no orphaned jobs', async () => {
    queryRaw.mockResolvedValue([]);
    expect(await service.reclaimOrphaned()).toBe(0);
    expect(captureException).not.toHaveBeenCalled();
  });

  it('raises a Sentry alert for each PERMANENTLY-FAILED orphan, not for re-queued ones', async () => {
    queryRaw.mockResolvedValue([
      row({ id: 'dead', status: 'failed' }),
      row({ id: 'requeued', status: 'pending' }),
    ]);
    await service.reclaimOrphaned();
    // Only the terminally-failed row alerts; the re-queued one will retry.
    expect(captureException).toHaveBeenCalledTimes(1);
    const [err, ctx] = captureException.mock.calls[0] as [
      Error,
      Record<string, unknown>,
    ];
    expect(err).toBeInstanceOf(Error);
    expect(ctx).toMatchObject({ jobId: 'dead', queue: 'imports' });
  });

  it('defaults last_error to the orphan reason in the alert when null', async () => {
    queryRaw.mockResolvedValue([row({ status: 'failed', last_error: null })]);
    await service.reclaimOrphaned();
    const [, ctx] = captureException.mock.calls[0] as [
      Error,
      Record<string, unknown>,
    ];
    expect(ctx.last_error).toContain('orphaned');
  });

  it('passes a cutoff ~15 minutes in the past as the query parameter', async () => {
    queryRaw.mockResolvedValue([]);
    const before = Date.now();
    await service.reclaimOrphaned();
    // Prisma.sql carries interpolated values (ORPHAN_ERROR string + cutoff Date).
    const sql = queryRaw.mock.calls[0][0] as { values: unknown[] };
    const cutoff = sql.values.find((v) => v instanceof Date) as Date;
    const ageMs = before - cutoff.getTime();
    expect(ageMs).toBeGreaterThanOrEqual(15 * 60 * 1000 - 2000);
    expect(ageMs).toBeLessThanOrEqual(15 * 60 * 1000 + 2000);
  });
});
