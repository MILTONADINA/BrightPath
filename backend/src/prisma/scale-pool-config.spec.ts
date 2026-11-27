import {
  POOL_BOUNDS,
  POOL_DEFAULTS,
  PoolConfigError,
  poolRetryAfterSeconds,
  resolvePoolConfig,
} from './pool-config.helper';

// SCALE-6 (INV-SCALE-005, ADR-009): pool sizing is read from config with
// validated bounds; an invalid value fails the boot instead of falling back.

describe('SCALE-6 pool sizing from validated config (INV-SCALE-005)', () => {
  it('SCALE-6-defaults: long-running and serverless defaults are the named carried-over values', () => {
    expect(resolvePoolConfig({})).toEqual({
      max: POOL_DEFAULTS.longRunningMax,
      acquireTimeoutMs: POOL_DEFAULTS.acquireTimeoutMs,
      idleTimeoutMs: POOL_DEFAULTS.idleTimeoutMs,
      allowExitOnIdle: false,
    });
    expect(resolvePoolConfig({ VERCEL: '1' })).toEqual(
      expect.objectContaining({
        max: POOL_DEFAULTS.serverlessMax,
        allowExitOnIdle: true,
      }),
    );
  });

  it('SCALE-6-config: explicit values within bounds are used as given', () => {
    expect(
      resolvePoolConfig({
        PG_POOL_MAX: '20',
        PG_POOL_ACQUIRE_TIMEOUT_MS: '1500',
        PG_POOL_IDLE_TIMEOUT_MS: '30000',
      }),
    ).toEqual({
      max: 20,
      acquireTimeoutMs: 1500,
      idleTimeoutMs: 30000,
      allowExitOnIdle: false,
    });
  });

  it.each([
    ['PG_POOL_MAX', '0'],
    ['PG_POOL_MAX', String(POOL_BOUNDS.max.max + 1)],
    ['PG_POOL_MAX', 'ten'],
    ['PG_POOL_MAX', '2.5'],
    ['PG_POOL_ACQUIRE_TIMEOUT_MS', '10'],
    ['PG_POOL_IDLE_TIMEOUT_MS', '-1'],
    ['BACKEND_INSTANCES', '0'],
  ])('SCALE-6-bounds: %s=%s fails the boot', (name, value) => {
    expect(() => resolvePoolConfig({ [name]: value })).toThrow(PoolConfigError);
  });

  it('SCALE-6-budget: the self-host pool must fit the declared Postgres connection budget', () => {
    expect(() =>
      resolvePoolConfig({
        PG_POOL_MAX: '40',
        BACKEND_INSTANCES: '2',
        PG_RESERVED_CONNECTIONS: '30',
        PG_MAX_CONNECTIONS: '100',
      }),
    ).toThrow(/exceeds PG_MAX_CONNECTIONS/);
    expect(
      resolvePoolConfig({
        PG_POOL_MAX: '35',
        BACKEND_INSTANCES: '2',
        PG_RESERVED_CONNECTIONS: '30',
        PG_MAX_CONNECTIONS: '100',
      }).max,
    ).toBe(35);
    // No declared budget: none is guessed.
    expect(resolvePoolConfig({ PG_POOL_MAX: '100' }).max).toBe(100);
  });

  it('SCALE-6-retry-after: one acquire window, rounded up, at least one second', () => {
    expect(poolRetryAfterSeconds({ acquireTimeoutMs: 100 })).toBe(1);
    expect(poolRetryAfterSeconds({ acquireTimeoutMs: 5000 })).toBe(5);
    expect(poolRetryAfterSeconds({ acquireTimeoutMs: 5001 })).toBe(6);
  });
});
