/**
 * SCALE-6 (INV-SCALE-005, ADR-009): Postgres pool sizing, read from config
 * with validated bounds. Nothing here is a hidden constant: every value is a
 * named default or bound below, and an invalid setting fails the boot rather
 * than silently falling back.
 *
 * Self-host target (ADR-009): one long-running NestJS process with a small
 * direct pool (no Supavisor). Postgres `max_connections` is shared with
 * GoTrue, storage-api, migrations and operator sessions, so when the operator
 * declares the budget the pool must fit inside it:
 *
 *   PG_POOL_MAX * BACKEND_INSTANCES + PG_RESERVED_CONNECTIONS <= PG_MAX_CONNECTIONS
 *
 * PG_MAX_CONNECTIONS and PG_RESERVED_CONNECTIONS are measured facts of the
 * target database (SHOW max_connections; the other services' pool sizes); they
 * are optional, and when absent no budget is asserted (it is not guessed).
 * Serverless (VERCEL set): every warm instance holds its own pool, so the
 * per-instance default is smaller and idle pools may exit.
 */

export const POOL_BOUNDS = Object.freeze({
  max: { min: 1, max: 100 },
  acquireTimeoutMs: { min: 100, max: 60_000 },
  idleTimeoutMs: { min: 1_000, max: 600_000 },
  instances: { min: 1, max: 64 },
  dbMaxConnections: { min: 1, max: 10_000 },
  reservedConnections: { min: 0, max: 10_000 },
});

/** Carried-over values from the previous inline pool (not measured targets). */
export const POOL_DEFAULTS = Object.freeze({
  serverlessMax: 3,
  longRunningMax: 10,
  acquireTimeoutMs: 5_000,
  idleTimeoutMs: 10_000,
  instances: 1,
});

export interface PoolConfig {
  max: number;
  acquireTimeoutMs: number;
  idleTimeoutMs: number;
  allowExitOnIdle: boolean;
}

export class PoolConfigError extends Error {}

type Env = Record<string, string | undefined>;

function bounded(
  env: Env,
  name: string,
  bounds: { min: number; max: number },
  fallback: number | undefined,
): number | undefined {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  if (!/^\d+$/.test(raw.trim())) {
    throw new PoolConfigError(`${name} must be a whole number`);
  }
  const value = Number(raw.trim());
  if (value < bounds.min || value > bounds.max) {
    throw new PoolConfigError(
      `${name} must be between ${bounds.min} and ${bounds.max}`,
    );
  }
  return value;
}

/** Resolve and validate the pool settings; throws PoolConfigError at boot. */
export function resolvePoolConfig(env: Env = process.env): PoolConfig {
  const serverless = !!env.VERCEL;
  const max = bounded(
    env,
    'PG_POOL_MAX',
    POOL_BOUNDS.max,
    serverless ? POOL_DEFAULTS.serverlessMax : POOL_DEFAULTS.longRunningMax,
  ) as number;
  const acquireTimeoutMs = bounded(
    env,
    'PG_POOL_ACQUIRE_TIMEOUT_MS',
    POOL_BOUNDS.acquireTimeoutMs,
    POOL_DEFAULTS.acquireTimeoutMs,
  ) as number;
  const idleTimeoutMs = bounded(
    env,
    'PG_POOL_IDLE_TIMEOUT_MS',
    POOL_BOUNDS.idleTimeoutMs,
    POOL_DEFAULTS.idleTimeoutMs,
  ) as number;
  const instances = bounded(
    env,
    'BACKEND_INSTANCES',
    POOL_BOUNDS.instances,
    POOL_DEFAULTS.instances,
  ) as number;
  const dbMax = bounded(
    env,
    'PG_MAX_CONNECTIONS',
    POOL_BOUNDS.dbMaxConnections,
    undefined,
  );
  const reserved = bounded(
    env,
    'PG_RESERVED_CONNECTIONS',
    POOL_BOUNDS.reservedConnections,
    0,
  ) as number;
  if (dbMax !== undefined && max * instances + reserved > dbMax) {
    throw new PoolConfigError(
      `PG_POOL_MAX (${max}) x BACKEND_INSTANCES (${instances}) + PG_RESERVED_CONNECTIONS (${reserved}) exceeds PG_MAX_CONNECTIONS (${dbMax})`,
    );
  }
  return { max, acquireTimeoutMs, idleTimeoutMs, allowExitOnIdle: serverless };
}

/** Retry-After (whole seconds) for a shed request: one acquire window, at least 1. */
export function poolRetryAfterSeconds(
  config: Pick<PoolConfig, 'acquireTimeoutMs'>,
): number {
  return Math.max(1, Math.ceil(config.acquireTimeoutMs / 1000));
}
