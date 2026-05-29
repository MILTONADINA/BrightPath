import { RateLimitService } from './rate-limit.service';
import { PrismaService } from '../prisma/prisma.service';

describe('RateLimitService', () => {
  let service: RateLimitService;
  const queryRaw = jest.fn();
  const prisma = { $queryRaw: queryRaw } as unknown as PrismaService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new RateLimitService(prisma);
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  it('allows when the incremented count is within the limit', async () => {
    queryRaw.mockResolvedValue([{ count: 3 }]);
    const result = await service.check('ip:1.2.3.4', 5, 60);
    expect(result).toEqual({ allowed: true, current: 3, remaining: 2 });
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('allows exactly at the boundary (count === max)', async () => {
    queryRaw.mockResolvedValue([{ count: 5 }]);
    const result = await service.check('ip', 5, 60);
    expect(result).toEqual({ allowed: true, current: 5, remaining: 0 });
  });

  it('blocks once the count exceeds the limit', async () => {
    queryRaw.mockResolvedValue([{ count: 6 }]);
    const result = await service.check('ip', 5, 60);
    expect(result).toEqual({ allowed: false, current: 6, remaining: 0 });
  });

  it('defaults to count 1 when the upsert returns no row', async () => {
    queryRaw.mockResolvedValue([]);
    const result = await service.check('ip', 5, 60);
    expect(result.current).toBe(1);
    expect(result.allowed).toBe(true);
  });

  it('coerces a bigint count from the driver', async () => {
    queryRaw.mockResolvedValue([{ count: BigInt(4) }]);
    const result = await service.check('ip', 5, 60);
    expect(result.current).toBe(4);
  });

  it('fails open when the query throws (limiter outage never blocks traffic)', async () => {
    queryRaw.mockRejectedValue(new Error('db down'));
    const result = await service.check('ip', 5, 60);
    expect(result).toEqual({ allowed: true, current: 0, remaining: 5 });
  });
});
