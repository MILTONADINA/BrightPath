// G3.5 / SECURITY_SPEC 1.2: the pre-gate budget must not let a client rotate
// host bits inside its IPv6 /64 (or an IPv4-mapped form) to evade the bound.
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ThrottlerException, type ThrottlerStorage } from '@nestjs/throttler';
import { ReleasePreGateThrottlerGuard } from './release-pregate-throttler.guard';

function storage(): ThrottlerStorage {
  const hits = new Map<string, number>();
  return {
    increment: (key: string, _ttl: number, limit: number) => {
      const n = (hits.get(key) ?? 0) + 1;
      hits.set(key, n);
      return Promise.resolve({
        totalHits: n,
        timeToExpire: 60,
        isBlocked: n > limit,
        timeToBlockExpire: n > limit ? 60 : 0,
      });
    },
  };
}

function ctx(ip: string, setHeader: jest.Mock): ExecutionContextHost {
  const req = { method: 'GET', path: '/widgets', ip };
  return new ExecutionContextHost([req, { setHeader }]);
}

async function admitted(g: ReleasePreGateThrottlerGuard, ip: string) {
  const setHeader = jest.fn();
  try {
    return await g.canActivate(ctx(ip, setHeader));
  } catch (e) {
    if (e instanceof ThrottlerException) {
      expect(e.getStatus()).toBe(429);
      expect(setHeader).toHaveBeenCalledWith(
        'Retry-After',
        expect.stringMatching(/^[1-9]\d*$/),
      );
      return false;
    }
    throw e;
  }
}

describe('G3.5 ReleasePreGateThrottlerGuard address normalization', () => {
  const original = { ...process.env };
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
    process.env.RELEASE_PREGATE_LIMIT = '2';
  });
  afterEach(() => {
    process.env = { ...original };
  });

  it('G3.5 hosts inside one IPv6 /64 share one pre-gate budget', async () => {
    const g = new ReleasePreGateThrottlerGuard(storage());
    const out = [
      await admitted(g, '2001:db8:1:2::1'),
      await admitted(g, '2001:db8:1:2::2'),
      await admitted(g, '2001:db8:1:2:ffff::3'),
    ];
    expect(out).toEqual([true, true, false]);
  });

  it('G3.5 an IPv4-mapped IPv6 address shares the IPv4 budget', async () => {
    const g = new ReleasePreGateThrottlerGuard(storage());
    const out = [
      await admitted(g, '198.51.100.7'),
      await admitted(g, '::ffff:198.51.100.7'),
      await admitted(g, '198.51.100.7'),
    ];
    expect(out).toEqual([true, true, false]);
  });

  it('G3.5 a different /64 keeps its own budget', async () => {
    const g = new ReleasePreGateThrottlerGuard(storage());
    await admitted(g, '2001:db8:1:2::1');
    await admitted(g, '2001:db8:1:2::2');
    expect(await admitted(g, '2001:db8:1:3::1')).toBe(true);
  });
});
