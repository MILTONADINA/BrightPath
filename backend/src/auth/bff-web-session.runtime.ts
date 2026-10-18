import { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { SupabaseStrategy } from './supabase.strategy';
import { BffHttpPolicy } from './bff-http-policy.helper';
import { BffProviderExchange } from './bff-provider-exchange.helper';
import { BffSessionAuthenticator } from './bff-session-authenticator';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import { BffSessionLifecycle } from './bff-session-lifecycle.helper';
import { BffSessionStore } from './bff-session.store';
import {
  loadBffRuntimeConfig,
  type BffRuntimeConfig,
} from './bff-runtime-config.helper';

export interface BffWebSessionComponents {
  policy: BffHttpPolicy;
  store: BffSessionStore;
  lifecycle: BffSessionLifecycle;
  authenticator: BffSessionAuthenticator;
  /** INV-SEC-030: the same key versions derive ceremony token and mailbox digests. */
  crypto: BffSessionCrypto;
  /** INV-SEC-030: password verification for step-up and credential change. */
  provider: BffProviderExchange;
  /** The exact configured portal origin; every ceremony link and challenge binds to it. */
  portalOrigin: string;
}

/**
 * Joins the reviewed BFF components under one server-owned configuration.
 * Without the exact enable flag the runtime is disabled and the endpoints
 * answer 503; with the flag and any invalid value, construction throws so a
 * misconfigured deployment never starts half-enabled. Keys never leave here.
 */
export class BffWebSessionRuntime {
  private static readonly logger = new Logger(BffWebSessionRuntime.name);

  private constructor(readonly components: BffWebSessionComponents | null) {}

  static disabled(): BffWebSessionRuntime {
    return new BffWebSessionRuntime(null);
  }

  static fromConfig(
    config: BffRuntimeConfig,
    db: Pick<PrismaService, '$queryRaw'>,
    strategy: Pick<SupabaseStrategy, 'validateProviderAccessToken'>,
    transport: typeof fetch = fetch,
    now: () => number = Date.now,
  ): BffWebSessionRuntime {
    const crypto = new BffSessionCrypto(
      config.keys.activeKeyId,
      config.keys.versions,
    );
    const store = new BffSessionStore(db, crypto);
    const authenticator = new BffSessionAuthenticator(store, strategy);
    const provider = new BffProviderExchange(
      config.provider.origin,
      config.provider.apiKey,
      config.provider.timeoutMs,
      transport,
    );
    const lifecycle = new BffSessionLifecycle(
      db,
      store,
      provider,
      strategy,
      authenticator,
      config.lifetimes,
      now,
    );
    return new BffWebSessionRuntime({
      policy: new BffHttpPolicy(
        config.portalOrigin,
        config.cookieMaxAgeSeconds,
        crypto,
      ),
      store,
      lifecycle,
      authenticator,
      crypto,
      provider,
      portalOrigin: config.portalOrigin,
    });
  }

  static fromEnvironment(
    env: Readonly<Record<string, string | undefined>>,
    db: Pick<PrismaService, '$queryRaw'>,
    strategy: Pick<SupabaseStrategy, 'validateProviderAccessToken'>,
  ): BffWebSessionRuntime {
    const config = loadBffRuntimeConfig(env);
    if (config === null) {
      BffWebSessionRuntime.logger.log('BFF web session runtime is disabled');
      return BffWebSessionRuntime.disabled();
    }
    return BffWebSessionRuntime.fromConfig(config, db, strategy);
  }
}
