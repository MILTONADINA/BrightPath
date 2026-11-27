import { ThrottlerException, type ThrottlerStorage } from '@nestjs/throttler';
import { ReleasePreGateThrottlerGuard } from './release-pregate-throttler.guard';

const ctx = (req: Record<string, unknown>, type = 'http') =>
  ({
    getType: () => type,
    switchToHttp: () => ({ getRequest: () => req }),
  }) as never;

describe('ReleasePreGateThrottlerGuard coverage gaps', () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original };
  });
  const restricted = () => {
    process.env.NODE_ENV = 'production';
  };

  it('passes non-http contexts without touching storage', async () => {
    const increment = jest.fn();
    const guard = new ReleasePreGateThrottlerGuard({
      increment,
    } as unknown as ThrottlerStorage);
    await expect(guard.canActivate(ctx({}, 'rpc'))).resolves.toBe(true);
    expect(increment).not.toHaveBeenCalled();
  });

  it('exempts GET health probes in a restricted runtime', async () => {
    restricted();
    const increment = jest.fn();
    const guard = new ReleasePreGateThrottlerGuard({
      increment,
    } as unknown as ThrottlerStorage);
    await expect(
      guard.canActivate(ctx({ method: 'GET', url: '/api/health?x=1' })),
    ).resolves.toBe(true);
    expect(increment).not.toHaveBeenCalled();
  });

  it('fails closed when the budget store is unavailable', async () => {
    restricted();
    const increment = jest.fn().mockRejectedValue(new Error('db down'));
    const guard = new ReleasePreGateThrottlerGuard({
      increment,
    } as unknown as ThrottlerStorage);
    await expect(
      guard.canActivate(ctx({ method: 'POST', path: '/x', ip: '1.1.1.1' })),
    ).rejects.not.toBeInstanceOf(ThrottlerException);
  });

  it('throttles a blocked client and warns on an invalid budget configuration', async () => {
    restricted();
    process.env.RELEASE_PREGATE_LIMIT = 'not-a-number';
    const increment = jest
      .fn()
      .mockResolvedValue({ totalHits: 1, isBlocked: true });
    const guard = new ReleasePreGateThrottlerGuard({
      increment,
    } as unknown as ThrottlerStorage);
    await expect(
      guard.canActivate(ctx({ method: 'POST', path: '/x' })),
    ).rejects.toBeInstanceOf(ThrottlerException);
    expect(increment.mock.calls[0][0]).toBe('release-pregate:unknown');
  });
});
