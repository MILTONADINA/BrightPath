import type { PrismaService } from '../prisma/prisma.service';
import type { SupabaseStrategy } from './supabase.strategy';
import {
  BffConfigError,
  resolveBffKeyVersions,
  type BffConfig,
} from './bff-config.helper';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import { BffHttpPolicy } from './bff-http-policy.helper';
import { BffSessionStore } from './bff-session.store';
import { BffProviderExchange } from './bff-provider-exchange.helper';
import { BffSessionAuthenticator } from './bff-session-authenticator';
import { BffSessionLifecycle } from './bff-session-lifecycle.helper';
import { BffRecoveryExchange } from './bff-recovery-exchange.helper';
import { BffRecoveryLifecycle } from './bff-recovery.helper';
import { BffSetupLifecycle, type BffCeremonyDeps } from './bff-setup.helper';
import { BffMfaExchange } from './bff-mfa-exchange.helper';
import { BffMfaLifecycle } from './bff-mfa.helper';
import { postgresAttemptBudget } from './bff-attempt-budget.helper';
import {
  CeremonyAudit,
  type CeremonyAuditWriter,
} from './bff-ceremony-audit.helper';

/** Injection token. Its value is null whenever BFF_WEB_SESSION_ENABLED is off. */
export const BFF_WEB_SESSION_RUNTIME = 'BFF_WEB_SESSION_RUNTIME';

/** Owner-supplied attempt windows (not configured by bff-config). */
const LOGIN_ATTEMPT_MS = 60_000;
const REFRESH_ATTEMPT_MS = 30_000;
const PROVIDER_TIMEOUT_MS = 10_000;

export interface BffWebSessionRuntime {
  readonly policy: BffHttpPolicy;
  readonly authenticator: BffSessionAuthenticator;
  readonly lifecycle: BffSessionLifecycle;
  readonly recovery: BffRecoveryLifecycle;
  readonly setup: BffSetupLifecycle;
  readonly mfa: BffMfaLifecycle;
  readonly idleMs: number;
}

type Env = Record<string, string | undefined>;

/**
 * Composes the already-tested BFF building blocks from validated config.
 * Returns null when disabled, touching no key, origin or provider variable.
 * Misconfiguration throws BffConfigError naming variables only (boot fails).
 */
export function createBffWebSessionRuntime(
  config: BffConfig,
  env: Env,
  db: Pick<PrismaService, '$queryRaw'>,
  strategy: Pick<SupabaseStrategy, 'validateProviderAccessToken'>,
  ceremonies: BffCeremonyDeps,
  audit: CeremonyAuditWriter | null = null,
): BffWebSessionRuntime | null {
  if (!config.enabled) return null;
  if (!config.lifetime || !config.keys) {
    throw new BffConfigError(['BFF_WEB_SESSION_ENABLED']);
  }
  const lifetime = config.lifetime;
  const crypto = new BffSessionCrypto(
    config.keys.activeKeyId,
    resolveBffKeyVersions(config, env),
  );
  const policy = wrapConfig(
    ['BFF_PORTAL_ORIGIN'],
    () =>
      new BffHttpPolicy(
        env.BFF_PORTAL_ORIGIN ?? '',
        lifetime.absoluteSeconds,
        crypto,
      ),
  );
  const provider = wrapConfig(
    ['SUPABASE_URL', 'SUPABASE_ANON_KEY'],
    () =>
      new BffProviderExchange(
        env.SUPABASE_URL ?? '',
        env.SUPABASE_ANON_KEY ?? '',
        PROVIDER_TIMEOUT_MS,
      ),
  );
  const recoveryProvider = wrapConfig(
    ['SUPABASE_URL', 'SUPABASE_ANON_KEY'],
    () =>
      new BffRecoveryExchange(
        env.SUPABASE_URL ?? '',
        env.SUPABASE_ANON_KEY ?? '',
        PROVIDER_TIMEOUT_MS,
      ),
  );
  const store = new BffSessionStore(db, crypto);
  const budget = postgresAttemptBudget(db);
  const authenticator = new BffSessionAuthenticator(store, strategy);
  const idleMs = lifetime.idleSeconds * 1000;
  const lifecycle = new BffSessionLifecycle(
    db,
    store,
    provider,
    strategy,
    authenticator,
    {
      idleMs,
      absoluteMs: lifetime.absoluteSeconds * 1000,
      loginAttemptMs: LOGIN_ATTEMPT_MS,
      refreshAttemptMs: REFRESH_ATTEMPT_MS,
    },
  );
  const ceremonyAudit = new CeremonyAudit(audit);
  const recovery = new BffRecoveryLifecycle(
    store,
    recoveryProvider,
    strategy,
    budget,
    ceremonyAudit,
  );
  const setup = new BffSetupLifecycle(ceremonies, store);
  const mfaProvider = wrapConfig(
    ['SUPABASE_URL', 'SUPABASE_ANON_KEY'],
    () =>
      new BffMfaExchange(
        env.SUPABASE_URL ?? '',
        env.SUPABASE_ANON_KEY ?? '',
        PROVIDER_TIMEOUT_MS,
      ),
  );
  const mfa = new BffMfaLifecycle(
    store,
    mfaProvider,
    provider,
    strategy,
    authenticator,
    {
      idleMs,
      absoluteMs: lifetime.absoluteSeconds * 1000,
      refreshAttemptMs: REFRESH_ATTEMPT_MS,
    },
    Date.now,
    budget,
    ceremonyAudit,
  );
  return { policy, authenticator, lifecycle, recovery, setup, mfa, idleMs };
}

function wrapConfig<T>(variables: string[], build: () => T): T {
  try {
    return build();
  } catch {
    // Constructor messages can echo nothing secret, but never leak them either.
    throw new BffConfigError(variables);
  }
}
