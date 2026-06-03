import { CacheService } from './cache.service';

describe('CacheService', () => {
  let service: CacheService;

  beforeEach(() => {
    service = new CacheService();
  });

  afterEach(() => {
    service.onModuleDestroy();
    jest.restoreAllMocks();
  });

  it('is always available', () => {
    expect(service.isAvailable()).toBe(true);
  });

  it('round-trips a value through set/get', async () => {
    await service.set('k', { a: 1 });
    expect(await service.get<{ a: number }>('k')).toEqual({ a: 1 });
  });

  it('returns null for a missing key', async () => {
    expect(await service.get('nope')).toBeNull();
  });

  it('expires entries past their TTL and frees the slot', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    await service.set('k', 'v', 60); // expires at 1_060_000
    expect(await service.get('k')).toBe('v');
    now.mockReturnValue(1_061_000);
    expect(await service.get('k')).toBeNull();
    expect(service.size).toBe(0);
  });

  it('treats ttl <= 0 (or omitted) as no expiry', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    await service.set('a', 'v', 0);
    await service.set('b', 'v');
    now.mockReturnValue(1_000_000 + 10 * 365 * 24 * 3600 * 1000);
    expect(await service.get('a')).toBe('v');
    expect(await service.get('b')).toBe('v');
  });

  it('deletes a key', async () => {
    await service.set('k', 'v');
    await service.del('k');
    expect(await service.get('k')).toBeNull();
  });

  it('exists reflects presence and expiry', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    await service.set('k', 'v', 30);
    expect(await service.exists('k')).toBe(true);
    expect(await service.exists('missing')).toBe(false);
    now.mockReturnValue(1_031_000);
    expect(await service.exists('k')).toBe(false);
  });

  describe('delPattern', () => {
    beforeEach(async () => {
      await service.set('sub:status:t1', 1);
      await service.set('sub:status:t2', 2);
      await service.set('other:t1', 3);
    });

    it('deletes by prefix wildcard', async () => {
      await service.delPattern('sub:status:*');
      expect(await service.exists('sub:status:t1')).toBe(false);
      expect(await service.exists('sub:status:t2')).toBe(false);
      expect(await service.exists('other:t1')).toBe(true);
    });

    it('deletes by suffix wildcard', async () => {
      await service.delPattern('*:t1');
      expect(await service.exists('sub:status:t1')).toBe(false);
      expect(await service.exists('other:t1')).toBe(false);
      expect(await service.exists('sub:status:t2')).toBe(true);
    });

    it('clears everything on a bare *', async () => {
      await service.delPattern('*');
      expect(service.size).toBe(0);
    });

    it('does an exact delete when the pattern has no wildcard', async () => {
      await service.delPattern('other:t1');
      expect(await service.exists('other:t1')).toBe(false);
      expect(await service.exists('sub:status:t1')).toBe(true);
    });
  });

  it('evicts the least-recently-used entry past the cap, honouring get() touches', async () => {
    const CAP = 5000;
    for (let i = 0; i <= CAP; i++) await service.set(`k${i}`, i); // CAP+1 sets
    expect(service.size).toBe(CAP);
    expect(await service.exists('k0')).toBe(false); // oldest evicted

    // Touch k1 → MRU; overflow by one more → next-oldest (k2) is evicted, k1 survives.
    await service.get('k1');
    await service.set('new', 1);
    expect(await service.exists('k1')).toBe(true);
    expect(await service.exists('k2')).toBe(false);
  });

  it('periodically sweeps expired entries via the init timer', async () => {
    jest.useFakeTimers();
    const now = jest.spyOn(Date, 'now').mockReturnValue(1000);
    service.onModuleInit();
    await service.set('k', 'v', 1); // expires at 2000
    now.mockReturnValue(100_000);
    jest.advanceTimersByTime(60_000); // fires sweep()
    expect(service.size).toBe(0);
    service.onModuleDestroy();
    jest.useRealTimers();
  });

  it('onModuleDestroy is safe when no timer was started', () => {
    expect(() => service.onModuleDestroy()).not.toThrow();
  });
});
