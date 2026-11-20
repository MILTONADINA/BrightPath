/**
 * Feature 42 FR-001 (BP-BLUEPRINT-0112-001, AC BP-BLUEPRINT-0112-AC-001):
 * start, callback or recovery for a disabled ceremony, or with a substituted
 * state, PKCE verifier, redirect destination or concurrent attempt, produces
 * no provider token and no session transition, invalidates the attempt and
 * emits `disabled ceremony invocation`.
 */
import { DomainException } from '../../common/errors/domain.exception';
import { BffConfigError } from '../bff-config.helper';
import {
  ceremoniesFlag,
  webCeremoniesRegistered,
} from './ceremony-config.helper';
import {
  ENABLED_PROVIDER_CEREMONIES,
  type ProviderCeremony,
} from './ceremony-catalogue';
import {
  attemptDigests,
  type ProviderAttemptRecord,
} from './provider-attempt.policy';
import { ProviderCeremonyFlow } from './provider-ceremony.helper';
import {
  CEREMONY_SIGNALS,
  type CeremonySignal,
} from './ceremony-signals.helper';

const ORIGIN = 'https://portal.example.test';
const STATE = 'S'.repeat(43);
const NOW = 1_800_000_000_000;

function codeOf(error: unknown): string | undefined {
  return error instanceof DomainException ? error.code : undefined;
}

function harness(
  opts: {
    enabled?: ProviderCeremony[];
    attempt?: ProviderAttemptRecord | null;
    consume?: boolean;
    begin?: string | null;
  } = {},
) {
  const signals: CeremonySignal[] = [];
  const attempts = {
    begin: jest
      .fn()
      .mockResolvedValue(opts.begin === undefined ? 'attempt-1' : opts.begin),
    findByState: jest.fn().mockResolvedValue(opts.attempt ?? null),
    invalidate: jest.fn().mockResolvedValue(undefined),
    invalidateFlight: jest.fn().mockResolvedValue(undefined),
    consume: jest.fn().mockResolvedValue(opts.consume ?? true),
  };
  const adapter = {
    authorizeUrl: jest.fn().mockReturnValue('https://idp.test/authorize'),
    exchangeCode: jest.fn(),
  };
  const store = { beginLogin: jest.fn(), create: jest.fn(), revoke: jest.fn() };
  const session = {
    store,
    strategy: { validateProviderAccessToken: jest.fn() },
    authenticator: { authenticate: jest.fn() },
    gate: { assert: jest.fn() },
    lifetimes: {
      idleMs: 3_600_000,
      absoluteMs: 43_200_000,
      loginAttemptMs: 300_000,
    },
  };
  const flow = new ProviderCeremonyFlow({
    attempts: attempts as never,
    signals: { emit: (s) => signals.push(s) },
    origin: ORIGIN,
    enabled: opts.enabled ? new Set(opts.enabled) : undefined,
    adapter: adapter as never,
    session: session as never,
    now: () => NOW,
  });
  return { flow, attempts, adapter, store, session, signals };
}

function attemptFor(
  ceremony: ProviderCeremony,
  values: { state: string; verifier: string; redirect: string; flight: string },
): ProviderAttemptRecord {
  const d = attemptDigests(ceremony);
  return {
    id: '11111111-1111-4111-8111-111111111111',
    ceremony,
    stateDigest: d.state(values.state),
    verifierDigest: d.verifier(values.verifier),
    redirectDigest: d.redirect(values.redirect),
    origin: ORIGIN,
    flightDigest: d.flight(values.flight),
    status: 'PENDING',
    expiresAt: new Date(NOW + 60_000),
  };
}

const facts = {
  authorizationPresent: false,
  presentedHandle: false,
  originAllowed: true,
};

describe('FR-001 disabled ceremonies and substituted attempts', () => {
  it('ships with no provider ceremony enabled (OWNER-IDENTITY-001)', () => {
    expect(ENABLED_PROVIDER_CEREMONIES.size).toBe(0);
  });

  it.each(['OAUTH', 'PASSKEY', 'MAGIC_LINK', 'OTP'] as const)(
    'start of disabled %s answers the disabled-operation response before any write or provider call',
    async (ceremony) => {
      const h = harness();
      const error = await h.flow
        .start(ceremony, '/portal', 'flight', ORIGIN)
        .catch((e) => e);
      expect(codeOf(error)).toBe('RELEASE.OPERATION.DISABLED');
      expect(h.attempts.begin).not.toHaveBeenCalled();
      expect(h.adapter.authorizeUrl).not.toHaveBeenCalled();
      expect(h.signals[0]).toMatchObject({
        signal: CEREMONY_SIGNALS.DISABLED_INVOCATION,
        ceremony,
      });
    },
  );

  it('callback of a disabled ceremony invalidates the named attempt and creates no session', async () => {
    const attempt = attemptFor('OAUTH', {
      state: STATE,
      verifier: 'v',
      redirect: '/portal',
      flight: 'f',
    });
    const h = harness({ attempt });
    const error = await h.flow
      .callback(
        {
          ceremony: 'OAUTH',
          state: STATE,
          code: 'c',
          verifier: 'v',
          redirect: '/portal',
          origin: ORIGIN,
          flightKey: 'f',
        },
        facts,
      )
      .catch((e) => e);
    expect(codeOf(error)).toBe('RELEASE.OPERATION.DISABLED');
    expect(h.attempts.invalidate).toHaveBeenCalledWith(
      attempt.id,
      'CEREMONY_DISABLED',
      NOW,
    );
    expect(h.adapter.exchangeCode).not.toHaveBeenCalled();
    expect(h.store.beginLogin).not.toHaveBeenCalled();
    expect(h.store.create).not.toHaveBeenCalled();
    expect(h.signals.map((s) => s.signal)).toContain(
      CEREMONY_SIGNALS.DISABLED_INVOCATION,
    );
  });

  it.each([
    ['state', { state: 'T'.repeat(43) }, 'UNKNOWN_ATTEMPT'],
    ['verifier', { verifier: 'other' }, 'VERIFIER_SUBSTITUTED'],
    ['redirect', { redirect: '/elsewhere' }, 'REDIRECT_SUBSTITUTED'],
    ['flight', { flightKey: 'other' }, 'FLIGHT_MISMATCH'],
    ['origin', { origin: 'https://evil.test' }, 'ORIGIN_MISMATCH'],
  ])(
    'a substituted %s yields no token, no session and invalidates the attempt',
    async (_label, override, reason) => {
      const attempt = attemptFor('OAUTH', {
        state: STATE,
        verifier: 'v',
        redirect: '/portal',
        flight: 'f',
      });
      const h = harness({
        enabled: ['OAUTH'],
        attempt: reason === 'UNKNOWN_ATTEMPT' ? null : attempt,
      });
      const presented = {
        ceremony: 'OAUTH' as const,
        state: STATE,
        code: 'c',
        verifier: 'v',
        redirect: '/portal',
        origin: ORIGIN,
        flightKey: 'f',
        ...override,
      };
      const error = await h.flow.callback(presented, facts).catch((e) => e);
      expect(codeOf(error)).toBe('AUTH.CEREMONY.ATTEMPT_INVALID');
      expect(h.adapter.exchangeCode).not.toHaveBeenCalled();
      expect(h.store.create).not.toHaveBeenCalled();
      if (reason !== 'UNKNOWN_ATTEMPT')
        expect(h.attempts.invalidate).toHaveBeenCalledWith(
          attempt.id,
          reason,
          NOW,
        );
      expect(h.signals.at(-1)).toMatchObject({
        signal: CEREMONY_SIGNALS.CEREMONY_DENIED,
        reason,
      });
    },
  );

  it('a concurrent second start invalidates the in-flight attempt and is refused', async () => {
    const h = harness({ enabled: ['OAUTH'], begin: null });
    const error = await h.flow
      .start('OAUTH', '/portal', 'flight', ORIGIN)
      .catch((e) => e);
    expect(codeOf(error)).toBe('AUTH.CEREMONY.ATTEMPT_INVALID');
    expect(h.attempts.invalidateFlight).toHaveBeenCalledWith(
      'OAUTH',
      'flight',
      'CONCURRENT_ATTEMPT',
      NOW,
    );
    expect(h.adapter.authorizeUrl).not.toHaveBeenCalled();
  });

  it('a concurrent callback that loses the consume CAS exchanges nothing', async () => {
    const attempt = attemptFor('OAUTH', {
      state: STATE,
      verifier: 'v',
      redirect: '/portal',
      flight: 'f',
    });
    const h = harness({ enabled: ['OAUTH'], attempt, consume: false });
    const error = await h.flow
      .callback(
        {
          ceremony: 'OAUTH',
          state: STATE,
          code: 'c',
          verifier: 'v',
          redirect: '/portal',
          origin: ORIGIN,
          flightKey: 'f',
        },
        facts,
      )
      .catch((e) => e);
    expect(codeOf(error)).toBe('AUTH.CEREMONY.ATTEMPT_INVALID');
    expect(h.adapter.exchangeCode).not.toHaveBeenCalled();
  });

  it('an unsafe redirect destination never creates an attempt', async () => {
    const h = harness({ enabled: ['OAUTH'] });
    for (const redirect of [
      'https://evil.test',
      '//evil.test',
      '/a/../b',
      '/\\evil',
      'javascript:x',
    ]) {
      await expect(
        h.flow.start('OAUTH', redirect, 'f', ORIGIN),
      ).rejects.toBeInstanceOf(DomainException);
    }
    expect(h.attempts.begin).not.toHaveBeenCalled();
  });
});

describe('FR-001 BFF_CEREMONIES_ENABLED switch', () => {
  const on = { BFF_WEB_SESSION_ENABLED: 'false' };
  it('is off when unset, empty or false and refuses boot on anything else', () => {
    expect(ceremoniesFlag({})).toBe(false);
    expect(ceremoniesFlag({ BFF_CEREMONIES_ENABLED: '' })).toBe(false);
    expect(ceremoniesFlag({ BFF_CEREMONIES_ENABLED: 'false' })).toBe(false);
    expect(ceremoniesFlag({ BFF_CEREMONIES_ENABLED: 'true' })).toBe(true);
    expect(() => ceremoniesFlag({ BFF_CEREMONIES_ENABLED: 'yes' })).toThrow(
      BffConfigError,
    );
  });
  it('registers no ceremony route unless BFF_WEB_SESSION_ENABLED is also true', () => {
    expect(
      webCeremoniesRegistered({ ...on, BFF_CEREMONIES_ENABLED: 'true' }),
    ).toBe(false);
    expect(webCeremoniesRegistered({})).toBe(false);
  });
});

describe('BP-BLUEPRINT-0112-001 FR-001 provider ceremonies create no token or session', () => {
  it('BP-BLUEPRINT-0112-001 FR-001: disabled, substituted and concurrent attempts yield no token, no session and an invalidated attempt', async () => {
    const disabled = harness();
    const attempt = attemptFor('OAUTH', {
      state: STATE,
      verifier: 'v',
      redirect: '/portal',
      flight: 'f',
    });
    const cb = harness({ attempt });
    const cbError = await cb.flow
      .callback(
        {
          ceremony: 'OAUTH',
          state: STATE,
          code: 'c',
          verifier: 'v',
          redirect: '/portal',
          origin: ORIGIN,
          flightKey: 'f',
        },
        facts,
      )
      .catch((e) => e);
    expect(codeOf(cbError)).toBe('RELEASE.OPERATION.DISABLED');
    expect(cb.attempts.invalidate).toHaveBeenCalledWith(
      attempt.id,
      'CEREMONY_DISABLED',
      NOW,
    );
    expect(cb.adapter.exchangeCode).not.toHaveBeenCalled();
    expect(cb.store.create).not.toHaveBeenCalled();
    expect(
      codeOf(
        await disabled.flow
          .start('PASSKEY', '/portal', 'f', ORIGIN)
          .catch((e) => e),
      ),
    ).toBe('RELEASE.OPERATION.DISABLED');
    expect(disabled.attempts.begin).not.toHaveBeenCalled();

    const substituted = harness({ enabled: ['OAUTH'], attempt });
    const subError = await substituted.flow
      .callback(
        {
          ceremony: 'OAUTH',
          state: STATE,
          code: 'c',
          verifier: 'forged',
          redirect: '/portal',
          origin: ORIGIN,
          flightKey: 'f',
        },
        facts,
      )
      .catch((e) => e);
    expect(codeOf(subError)).toBe('AUTH.CEREMONY.ATTEMPT_INVALID');
    expect(substituted.attempts.invalidate).toHaveBeenCalledWith(
      attempt.id,
      'VERIFIER_SUBSTITUTED',
      NOW,
    );
    expect(substituted.adapter.exchangeCode).not.toHaveBeenCalled();
    expect(substituted.store.create).not.toHaveBeenCalled();

    const concurrent = harness({ enabled: ['OAUTH'], begin: null });
    expect(
      codeOf(
        await concurrent.flow
          .start('OAUTH', '/portal', 'f', ORIGIN)
          .catch((e) => e),
      ),
    ).toBe('AUTH.CEREMONY.ATTEMPT_INVALID');
    expect(concurrent.attempts.invalidateFlight).toHaveBeenCalledWith(
      'OAUTH',
      'f',
      'CONCURRENT_ATTEMPT',
      NOW,
    );
  });
});
