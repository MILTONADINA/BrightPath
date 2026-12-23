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
import { compareBffSessionPolicy } from './web-credentials/bff-session-policy';
import { BffSubjectReference } from './bff-subject-reference.helper';
import { providerInternalTransport } from './provider-internal-transport.helper';
import { NativeOnlineProviderRevoker } from './native-provider-revocation-helper';

/** Injection token. Its value is null whenever BFF_WEB_SESSION_ENABLED is off. */
export { BFF_WEB_SESSION_RUNTIME } from './bff-web-session.token';

/** Required policy projection; never substitute a compiled attempt window. */
function requiredDuration(env: Env, name: string, multiplier = 1): number {
  const raw = env[name]?.trim();
  const value = raw && /^[1-9]\d*$/.test(raw) ? Number(raw) * multiplier : NaN;
  if (!Number.isSafeInteger(value)) throw new BffConfigError([name]);
  return value;
}

export interface BffWebSessionRuntime {
  readonly policy: BffHttpPolicy;
  readonly authenticator: BffSessionAuthenticator;
  readonly lifecycle: BffSessionLifecycle;
  readonly idleMs: number;
  /**
   * ADR-007 §7 subject reference, keyed from server-only configuration
   * (BFF_SUBJECT_REFERENCE_KEY). A missing or short key does not stop boot:
   * it refuses sign-in and refresh, and no key is ever generated here.
   */
  readonly subjectReference: BffSubjectReference;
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
  strategy: Pick<
    SupabaseStrategy,
    'validateProviderAccessToken' | 'applyBrowserSupportElevation'
  >,
): BffWebSessionRuntime | null {
  if (!config.enabled) return null;
  if (!config.lifetime || !config.keys) {
    throw new BffConfigError(['BFF_WEB_SESSION_ENABLED']);
  }
  const lifetime = config.lifetime;
  const loginAttemptMs = requiredDuration(
    env,
    'BFF_LOGIN_ATTEMPT_SECONDS',
    1000,
  );
  const refreshAttemptMs = requiredDuration(
    env,
    'BFF_REFRESH_ATTEMPT_SECONDS',
    1000,
  );
  const providerTimeoutMs = requiredDuration(env, 'BFF_PROVIDER_TIMEOUT_MS');
  // Feature 42 FR-013: refuse boot when any limit is longer than the
  // approved OPS-KEYS-001 policy (shortening is always allowed).
  const drift = compareBffSessionPolicy({
    idleMs: lifetime.idleSeconds * 1000,
    absoluteMs: lifetime.absoluteSeconds * 1000,
    loginAttemptMs,
    refreshAttemptMs,
    providerTimeoutMs,
  });
  if (drift.length > 0) {
    const names: Record<string, string> = {
      idleMs: 'BFF_IDLE_TIMEOUT_SECONDS',
      absoluteMs: 'BFF_ABSOLUTE_TIMEOUT_SECONDS',
      loginAttemptMs: 'BFF_LOGIN_ATTEMPT_SECONDS',
      refreshAttemptMs: 'BFF_REFRESH_ATTEMPT_SECONDS',
      providerTimeoutMs: 'BFF_PROVIDER_TIMEOUT_MS',
    };
    throw new BffConfigError(
      drift.map((d) => names[d.field] ?? 'BFF_WEB_SESSION_ENABLED'),
    );
  }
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
    [
      'SUPABASE_URL',
      'SUPABASE_ANON_KEY',
      'SUPABASE_INTERNAL_URL',
      'AUTH_CEREMONY_HASH_KEY',
    ],
    () =>
      new BffProviderExchange(
        env.SUPABASE_URL ?? '',
        env.SUPABASE_ANON_KEY ?? '',
        providerTimeoutMs,
        providerInternalTransport(env),
      ),
  );
  const revoker = new NativeOnlineProviderRevoker(
    env.SUPABASE_URL ?? '',
    env.SUPABASE_ANON_KEY ?? '',
    providerInternalTransport(env),
  );
  const store = new BffSessionStore(db, crypto, (accessToken, userId) =>
    revoker.revoke(accessToken, userId),
  );
  const authenticator = new BffSessionAuthenticator(
    store,
    strategy,
    (principal, id, request) =>
      request
        ? strategy.applyBrowserSupportElevation(principal, id, request)
        : Promise.resolve(principal),
  );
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
      loginAttemptMs,
      refreshAttemptMs,
    },
  );
  const subjectReference = BffSubjectReference.fromEnv(env);
  return { policy, authenticator, lifecycle, idleMs, subjectReference };
}

function wrapConfig<T>(variables: string[], build: () => T): T {
  try {
    return build();
  } catch {
    // Constructor messages can echo nothing secret, but never leak them either.
    throw new BffConfigError(variables);
  }
}
