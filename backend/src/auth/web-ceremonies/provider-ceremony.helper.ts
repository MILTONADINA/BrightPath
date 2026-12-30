import {
  CEREMONY_LIMITS,
  ENABLED_PROVIDER_CEREMONIES,
  type ProviderCeremony,
} from './ceremony-catalogue';
import {
  createCeremonyToken,
  isCeremonyToken,
  pkceChallenge,
} from './ceremony-digest.helper';
import {
  ceremonyAttemptInvalid,
  ceremonyDisabled,
} from './ceremony-errors.helper';
import type { ProviderCeremonyAdapter } from './ceremony-provider.port';
import {
  createCeremonySession,
  type CeremonySessionDeps,
} from './ceremony-session.helper';
import {
  CEREMONY_SIGNALS,
  type CeremonySignalSink,
} from './ceremony-signals.helper';
import {
  decideProviderCallback,
  isSafeRedirectPath,
  type ProviderCallbackPresentation,
} from './provider-attempt.policy';
import type { ProviderAttemptStore } from './provider-attempt.store';
import type { SessionCreationFacts } from './session-creation.gate';
import type { BffProviderCredentials } from '../bff-session-crypto.helper';

export interface ProviderCeremonyDeps {
  readonly attempts: ProviderAttemptStore;
  readonly signals: CeremonySignalSink;
  /** Exact allowed portal origin. */
  readonly origin: string;
  /** Frozen empty in production (OWNER-IDENTITY-001); tests may inject. */
  readonly enabled?: ReadonlySet<ProviderCeremony>;
  /** No production adapter exists; null keeps every ceremony disabled. */
  readonly adapter?: ProviderCeremonyAdapter | null;
  readonly session?: CeremonySessionDeps | null;
  readonly now?: () => number;
}

type RequestFacts = Pick<
  SessionCreationFacts,
  'authorizationPresent' | 'presentedHandle' | 'originAllowed'
>;

/**
 * Feature 42 FR-001 / US-42.1: generic provider start/callback state machine.
 * A disabled ceremony answers the registered disabled-operation response
 * before any provider call, attempt write, cookie or session, invalidates any
 * attempt named by the presented state, and emits `disabled ceremony
 * invocation`. A substituted state, verifier, redirect, origin or flight key,
 * an expired attempt or a lost consume race invalidates the attempt and
 * yields no provider token, no cookie and no session row.
 */
export class ProviderCeremonyFlow {
  private readonly enabled: ReadonlySet<ProviderCeremony>;
  private readonly now: () => number;

  constructor(private readonly deps: ProviderCeremonyDeps) {
    this.enabled = deps.enabled ?? ENABLED_PROVIDER_CEREMONIES;
    this.now = deps.now ?? Date.now;
  }

  private live(ceremony: ProviderCeremony): ProviderCeremonyAdapter | null {
    return this.enabled.has(ceremony) && this.deps.adapter && this.deps.session
      ? this.deps.adapter
      : null;
  }

  private disabled(ceremony: ProviderCeremony, ref?: string): never {
    this.deps.signals.emit({
      signal: CEREMONY_SIGNALS.DISABLED_INVOCATION,
      ceremony,
      reason: 'CEREMONY_DISABLED',
      ref,
    });
    throw ceremonyDisabled();
  }

  private refuse(
    ceremony: ProviderCeremony,
    reason: string,
    ref?: string,
  ): never {
    this.deps.signals.emit({
      signal: CEREMONY_SIGNALS.CEREMONY_DENIED,
      ceremony,
      reason,
      ref,
    });
    throw ceremonyAttemptInvalid();
  }

  async start(
    ceremony: ProviderCeremony,
    redirect: string,
    flightKey: string,
    requestOrigin: string | undefined,
  ): Promise<{ authorizeUrl: string; state: string; verifier: string }> {
    const adapter = this.live(ceremony);
    if (!adapter) return this.disabled(ceremony);
    if (!isSafeRedirectPath(redirect))
      return this.refuse(ceremony, 'REDIRECT_REFUSED');
    if (requestOrigin !== this.deps.origin)
      return this.refuse(ceremony, 'ORIGIN_MISMATCH');
    const nowMs = this.now();
    const state = createCeremonyToken();
    const verifier = createCeremonyToken();
    const id = await this.deps.attempts.begin({
      ceremony,
      state,
      verifier,
      redirect,
      origin: this.deps.origin,
      flightKey,
      expiresAt: new Date(nowMs + CEREMONY_LIMITS.providerAttemptMs),
    });
    if (id === null) {
      // A concurrent attempt: neither the old nor the new one may complete.
      await this.deps.attempts.invalidateFlight(
        ceremony,
        flightKey,
        'CONCURRENT_ATTEMPT',
        nowMs,
      );
      return this.refuse(ceremony, 'CONCURRENT_ATTEMPT');
    }
    const authorizeUrl = adapter.authorizeUrl({
      ceremony,
      state,
      codeChallenge: pkceChallenge(verifier),
      redirect,
    });
    return { authorizeUrl, state, verifier };
  }

  async callback(
    presented: ProviderCallbackPresentation & { code: string },
    request: RequestFacts,
  ) {
    const nowMs = this.now();
    const attempt = isCeremonyToken(presented.state)
      ? await this.deps.attempts.findByState(
          presented.ceremony,
          presented.state,
        )
      : null;
    const adapter = this.live(presented.ceremony);
    if (!adapter) {
      if (attempt)
        await this.deps.attempts.invalidate(
          attempt.id,
          'CEREMONY_DISABLED',
          nowMs,
        );
      return this.disabled(presented.ceremony, attempt?.id);
    }
    const decision = decideProviderCallback(attempt, presented, nowMs);
    if (!decision.ok) {
      if (attempt)
        await this.deps.attempts.invalidate(attempt.id, decision.reason, nowMs);
      return this.refuse(presented.ceremony, decision.reason, attempt?.id);
    }
    const id = attempt!.id;
    if (!(await this.deps.attempts.consume(id, nowMs)))
      return this.refuse(presented.ceremony, 'CONCURRENT_ATTEMPT', id);
    let credentials: BffProviderCredentials;
    let subject: string | null = null;
    const session = this.deps.session!;
    try {
      credentials = await adapter.exchangeCode({
        ceremony: presented.ceremony,
        code: presented.code,
        verifier: presented.verifier,
        redirect: presented.redirect,
      });
      subject = (
        await session.strategy.validateProviderAccessToken(
          credentials.accessToken,
        )
      ).userId;
    } catch {
      return this.refuse(presented.ceremony, 'PROVIDER_EXCHANGE_FAILED', id);
    }
    return createCeremonySession(
      session,
      presented.ceremony,
      {
        ...request,
        ceremonyEnabled: true,
        attemptWon: true,
        ceremonyUserId: subject,
      },
      credentials,
      id,
    );
  }
}
