import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { BffConfigError } from '../bff-config.helper';
import { BffSubjectReference } from '../bff-subject-reference.helper';
import {
  attemptDigests,
  type ProviderAttemptRecord,
} from './provider-attempt.policy';
import { ProviderCeremonyFlow } from './provider-ceremony.helper';
import { ProviderCeremonyController } from './provider-ceremony.controller';
import { RecoveryCeremony } from './recovery-ceremony.helper';
import {
  createCeremonySession,
  firstRequestAuthority,
} from './ceremony-session.helper';
import { SessionCreationGate } from './session-creation.gate';
import { digestsEqual, pkceChallenge } from './ceremony-digest.helper';
import { createWebCeremoniesRuntime } from './web-ceremonies.runtime';
import { CEREMONY_SIGNALS } from './ceremony-signals.helper';

const ORIGIN = 'https://portal.example.test';
const USER = 'user-1';
const STATE = 'A'.repeat(43);
const VERIFIER = 'B'.repeat(43);
const REDIRECT = '/portal';
const FLIGHT = 'flight-1';
const NOW = 1_800_000_000_000;
const PASSWORD = 'Str0ng!Passw0rd';

const key = (byte: number) => Buffer.alloc(32, byte).toString('base64url');

function bffEnv(): Record<string, string> {
  return {
    BFF_WEB_SESSION_ENABLED: 'true',
    BFF_CEREMONIES_ENABLED: 'true',
    BFF_PORTAL_ORIGIN: ORIGIN,
    BFF_SESSION_ACTIVE_KEY_ID: 'v1',
    BFF_SESSION_KEYS: 'v1',
    BFF_HANDLE_KEY_V1: key(1),
    BFF_ENCRYPTION_KEY_V1: key(2),
    BFF_IDLE_TIMEOUT_SECONDS: '1800',
    BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
  };
}

describe('createWebCeremoniesRuntime', () => {
  const bff = { policy: { name: 'policy' } };

  it('returns null when the BFF runtime or the ceremony switch is off', () => {
    expect(createWebCeremoniesRuntime(bffEnv(), null, {} as never)).toBeNull();
    expect(
      createWebCeremoniesRuntime(
        { ...bffEnv(), BFF_CEREMONIES_ENABLED: 'false' },
        bff as never,
        {} as never,
      ),
    ).toBeNull();
  });

  it('builds every ceremony collaborator when both switches are on', () => {
    const runtime = createWebCeremoniesRuntime(
      bffEnv(),
      bff as never,
      {} as never,
    );
    expect(runtime).not.toBeNull();
    expect(runtime!.policy).toBe(bff.policy);
    expect(runtime!.providerFlow).toBeInstanceOf(ProviderCeremonyFlow);
    expect(runtime!.recovery).toBeInstanceOf(RecoveryCeremony);
    expect(runtime!.gate).toBeInstanceOf(SessionCreationGate);
    expect(runtime!.context.store).toBeDefined();
  });

  it('refuses a ceremony switch that is not true or false', () => {
    expect(() =>
      createWebCeremoniesRuntime(
        { ...bffEnv(), BFF_CEREMONIES_ENABLED: 'maybe' },
        bff as never,
        {} as never,
      ),
    ).toThrow(BffConfigError);
  });
});

function flowHarness(begin: string | null = 'attempt-1') {
  const signals: Array<{ signal: string; reason?: string }> = [];
  const attempts = {
    begin: jest.fn().mockResolvedValue(begin),
    findByState: jest.fn(),
    invalidate: jest.fn().mockResolvedValue(undefined),
    invalidateFlight: jest.fn().mockResolvedValue(undefined),
    consume: jest.fn().mockResolvedValue(true),
  };
  const adapter = {
    authorizeUrl: jest.fn().mockReturnValue('https://idp.test/authorize'),
    exchangeCode: jest
      .fn()
      .mockResolvedValue({ accessToken: 'at', refreshToken: 'rt' }),
  };
  const store = {
    beginLogin: jest.fn().mockResolvedValue('login-attempt'),
    create: jest.fn().mockResolvedValue({ handle: 'k1.handle' }),
    revoke: jest.fn().mockResolvedValue(true),
  };
  const session = {
    store,
    strategy: {
      validateProviderAccessToken: jest.fn().mockResolvedValue({
        userId: USER,
        tenant_id: undefined,
        role: 'teacher',
      }),
    },
    authenticator: {
      authenticate: jest
        .fn()
        .mockResolvedValue({ userId: USER, role: 'teacher' }),
    },
    gate: new SessionCreationGate({ emit: (s) => signals.push(s) }),
    lifetimes: { idleMs: 60_000, absoluteMs: 120_000, loginAttemptMs: 30_000 },
    now: () => NOW,
  };
  const flow = new ProviderCeremonyFlow({
    attempts: attempts as never,
    signals: { emit: (s) => signals.push(s) },
    origin: ORIGIN,
    enabled: new Set(['OAUTH'] as const),
    adapter: adapter as never,
    session: session as never,
    now: () => NOW,
  });
  return { flow, attempts, adapter, store, session, signals };
}

function pendingAttempt(): ProviderAttemptRecord {
  const d = attemptDigests('OAUTH');
  return {
    id: 'attempt-9',
    ceremony: 'OAUTH',
    stateDigest: d.state(STATE),
    verifierDigest: d.verifier(VERIFIER),
    redirectDigest: d.redirect(REDIRECT),
    origin: ORIGIN,
    flightDigest: d.flight(FLIGHT),
    status: 'PENDING',
    expiresAt: new Date(NOW + 60_000),
  };
}

describe('ProviderCeremonyFlow enabled paths', () => {
  it('starts an attempt and returns the authorize URL, state and verifier', async () => {
    const h = flowHarness();
    const started = await h.flow.start('OAUTH', REDIRECT, FLIGHT, ORIGIN);
    expect(started.authorizeUrl).toBe('https://idp.test/authorize');
    expect(h.adapter.authorizeUrl).toHaveBeenCalledWith({
      ceremony: 'OAUTH',
      state: started.state,
      codeChallenge: pkceChallenge(started.verifier),
      redirect: REDIRECT,
    });
    expect(h.attempts.begin).toHaveBeenCalledWith(
      expect.objectContaining({
        ceremony: 'OAUTH',
        origin: ORIGIN,
        flightKey: FLIGHT,
      }),
    );
  });

  it('refuses a start whose origin does not match the portal', async () => {
    const h = flowHarness();
    const error = await h.flow
      .start('OAUTH', REDIRECT, FLIGHT, 'https://other.test')
      .catch((e) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect(h.attempts.begin).not.toHaveBeenCalled();
    expect(h.signals.some((s) => s.reason === 'ORIGIN_MISMATCH')).toBe(true);
  });

  it('a disabled callback with a non-token state invalidates nothing', async () => {
    const h = flowHarness();
    const disabled = new ProviderCeremonyFlow({
      attempts: h.attempts as never,
      signals: { emit: (s) => h.signals.push(s) },
      origin: ORIGIN,
      adapter: null,
      session: null,
      now: () => NOW,
    });
    const error = await disabled
      .callback(
        {
          ceremony: 'OAUTH',
          state: 'short',
          code: 'c',
          verifier: VERIFIER,
          redirect: REDIRECT,
          origin: ORIGIN,
          flightKey: FLIGHT,
        },
        {
          authorizationPresent: false,
          presentedHandle: false,
          originAllowed: true,
        },
      )
      .catch((e) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect(h.attempts.findByState).not.toHaveBeenCalled();
    expect(h.attempts.invalidate).not.toHaveBeenCalled();
  });

  it('invalidates the flight when a concurrent begin loses', async () => {
    const h = flowHarness(null);
    const error = await h.flow
      .start('OAUTH', REDIRECT, FLIGHT, ORIGIN)
      .catch((e) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect(h.attempts.invalidateFlight).toHaveBeenCalledWith(
      'OAUTH',
      FLIGHT,
      'CONCURRENT_ATTEMPT',
      NOW,
    );
    expect(h.adapter.authorizeUrl).not.toHaveBeenCalled();
  });

  it('exchanges the code and issues an identity-scoped session', async () => {
    const h = flowHarness();
    h.attempts.findByState.mockResolvedValue(pendingAttempt());
    const session = await h.flow.callback(
      {
        ceremony: 'OAUTH',
        state: STATE,
        code: 'code-1',
        verifier: VERIFIER,
        redirect: REDIRECT,
        origin: ORIGIN,
        flightKey: FLIGHT,
      },
      {
        authorizationPresent: false,
        presentedHandle: false,
        originAllowed: true,
      },
    );
    expect(session.handle).toBe('k1.handle');
    expect(h.store.create).toHaveBeenCalledWith(
      'login-attempt',
      { userId: USER, tenantId: null, scope: 'identity' },
      { accessToken: 'at', refreshToken: 'rt' },
      expect.any(Date),
      expect.any(Date),
    );
  });

  it('refuses the attempt when the provider exchange throws', async () => {
    const h = flowHarness();
    h.attempts.findByState.mockResolvedValue(pendingAttempt());
    h.adapter.exchangeCode.mockRejectedValue(new Error('idp'));
    const error = await h.flow
      .callback(
        {
          ceremony: 'OAUTH',
          state: STATE,
          code: 'code-1',
          verifier: VERIFIER,
          redirect: REDIRECT,
          origin: ORIGIN,
          flightKey: FLIGHT,
        },
        {
          authorizationPresent: false,
          presentedHandle: false,
          originAllowed: true,
        },
      )
      .catch((e) => e);
    expect((error as DomainException).code).toBeDefined();
    expect(h.signals.some((s) => s.reason === 'PROVIDER_EXCHANGE_FAILED')).toBe(
      true,
    );
    expect(h.store.create).not.toHaveBeenCalled();
  });
});

describe('RecoveryCeremony remaining branches', () => {
  function recovery(overrides: Record<string, unknown> = {}) {
    const deps = {
      db: {
        $queryRaw: jest.fn().mockResolvedValue([{ id: USER }, { id: 'other' }]),
      },
      links: {
        issue: jest.fn().mockResolvedValue({ token: 'tok', linkId: 'link-1' }),
        claim: jest.fn().mockResolvedValue({
          outcome: 'CLAIMED',
          userId: USER,
          linkId: 'link-1',
          generation: 1,
        }),
        failClaim: jest.fn().mockResolvedValue(undefined),
        complete: jest.fn().mockResolvedValue(true),
      },
      provider: {
        deliverLink: jest.fn().mockResolvedValue(undefined),
        setPassword: jest.fn().mockResolvedValue(undefined),
      },
      sessions: { revokeAll: jest.fn().mockResolvedValue(undefined) },
      revokeBearerSessions: jest.fn().mockResolvedValue({}),
      revokeProviderSessions: jest.fn().mockResolvedValue(0),
      reconcileProviderSessions: jest.fn().mockResolvedValue(0),
      signals: { emit: jest.fn() },
      origin: ORIGIN,
      now: () => NOW,
      ...overrides,
    };
    return { deps, ceremony: new RecoveryCeremony(deps as never) };
  }

  it('returns on an exact replay and rejects an invalid claim', async () => {
    const replay = recovery();
    replay.deps.links.claim.mockResolvedValue({
      outcome: 'REPLAYED',
      linkId: 'link-1',
      userId: USER,
    });
    await expect(
      replay.ceremony.complete(
        'PASSWORD_RECOVERY',
        STATE,
        PASSWORD,
        'idem-test-1',
        ORIGIN,
      ),
    ).resolves.toBeUndefined();
    expect(replay.deps.provider.setPassword).not.toHaveBeenCalled();
    // FR-015: the replay retries the owed provider revokes, nothing else.
    expect(replay.deps.reconcileProviderSessions).toHaveBeenCalledWith(USER);
    expect(replay.deps.revokeBearerSessions).not.toHaveBeenCalled();

    const invalid = recovery();
    invalid.deps.links.claim.mockResolvedValue({
      outcome: 'INVALID',
      reason: 'EXPIRED',
      linkId: 'link-1',
    });
    const error = await invalid.ceremony
      .complete(
        'PASSWORD_RECOVERY',
        'not-a-token',
        PASSWORD,
        'idem-test-1',
        ORIGIN,
      )
      .catch((e) => e);
    expect(error).toBeInstanceOf(DomainException);
    const weak = await invalid.ceremony
      .complete('PASSWORD_RECOVERY', STATE, 'short', 'idem-test-1', ORIGIN)
      .catch((e) => e);
    expect(weak).toBeInstanceOf(DomainException);
    const claimed = await invalid.ceremony
      .complete('PASSWORD_RECOVERY', STATE, PASSWORD, 'idem-test-1', ORIGIN)
      .catch((e) => e);
    expect(claimed).toBeInstanceOf(DomainException);
    expect(invalid.deps.signals.emit).toHaveBeenCalledWith(
      expect.objectContaining({
        signal: CEREMONY_SIGNALS.CLAIM_REJECTED,
        reason: 'EXPIRED',
      }),
    );
  });

  it('treats an ambiguous identity lookup as no account', async () => {
    const { deps, ceremony } = recovery();
    await expect(ceremony.startRecovery('a@b.test')).resolves.toBeUndefined();
    expect(deps.links.issue).not.toHaveBeenCalled();
  });

  it('maps a lookup failure to the unavailable ceremony error', async () => {
    const { ceremony } = recovery({
      db: { $queryRaw: jest.fn().mockRejectedValue(new Error('db')) },
    });
    const error = await ceremony.startRecovery('a@b.test').catch((e) => e);
    expect(error).toBeInstanceOf(DomainException);
  });

  it('emits the issue limit when the link store declines', async () => {
    const { deps, ceremony } = recovery();
    deps.links.issue.mockResolvedValue(null);
    await ceremony.issueSetupLink(USER);
    expect(deps.signals.emit).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'ISSUE_LIMIT' }),
    );
    expect(deps.provider.deliverLink).not.toHaveBeenCalled();
  });

  it('issues a setup link and records delivery failure', async () => {
    const { deps, ceremony } = recovery();
    deps.db.$queryRaw.mockResolvedValue([{ id: USER }]);
    deps.provider.deliverLink.mockRejectedValue(new Error('smtp'));
    await ceremony.issueSetupLink(USER);
    expect(deps.provider.deliverLink).toHaveBeenCalledWith(
      USER,
      'SETUP',
      expect.stringContaining('#token=tok'),
      'link-1',
    );
    expect(deps.signals.emit).toHaveBeenCalledWith(
      expect.objectContaining({
        signal: CEREMONY_SIGNALS.DELIVERY_FAILED,
        ref: 'link-1',
      }),
    );
  });

  it('records storage failure while issuing', async () => {
    const { deps, ceremony } = recovery();
    deps.links.issue.mockRejectedValue(new Error('store'));
    await ceremony.issueSetupLink(USER);
    expect(deps.signals.emit).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'STORAGE_UNAVAILABLE' }),
    );
  });

  it('rolls the claim back when the password write fails', async () => {
    const { deps, ceremony } = recovery();
    deps.provider.setPassword.mockRejectedValue(new Error('auth'));
    const error = await ceremony
      .complete('PASSWORD_RECOVERY', STATE, PASSWORD, 'idem-test-1', ORIGIN)
      .catch((e) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect(deps.links.failClaim).toHaveBeenCalledWith(
      'link-1',
      NOW,
      'idem-test-1',
      1,
    );
    // FR-016 fence first: the sessions already ended before the write failed,
    // and the link was not consumed, so the user simply retries.
    expect(deps.sessions.revokeAll).toHaveBeenCalledTimes(1);
    expect(deps.links.complete).not.toHaveBeenCalled();
  });

  it('rejects when a concurrent completion already spent the link', async () => {
    const { deps, ceremony } = recovery();
    deps.links.complete.mockResolvedValue(false);
    const error = await ceremony
      .complete('ACCOUNT_SETUP', STATE, PASSWORD, 'idem-test-1', ORIGIN)
      .catch((e) => e);
    expect(error).toBeInstanceOf(DomainException);
    // The fences ran before the link was consumed (FR-016 fence first); the
    // losing call ends nothing at the provider: the winner does.
    expect(deps.sessions.revokeAll).toHaveBeenCalledTimes(2);
    expect(deps.revokeProviderSessions).not.toHaveBeenCalled();
  });

  it('refuses success when session revocation fails', async () => {
    const { deps, ceremony } = recovery();
    deps.sessions.revokeAll.mockRejectedValue(new Error('store'));
    const error = await ceremony
      .complete('PASSWORD_RECOVERY', STATE, PASSWORD, 'idem-test-1', ORIGIN)
      .catch((e) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect(deps.sessions.revokeAll).toHaveBeenCalledWith(USER);
  });

  it('FR-016 a revocation failure leaves the link unconsumed and the same intent retries to completion', async () => {
    const { deps, ceremony } = recovery();
    deps.sessions.revokeAll.mockRejectedValueOnce(new Error('store'));
    await expect(
      ceremony.complete(
        'PASSWORD_RECOVERY',
        STATE,
        PASSWORD,
        'idem-test-1',
        ORIGIN,
      ),
    ).rejects.toBeInstanceOf(DomainException);
    // Fence first: the failed revocation came before the password write and
    // before the link was consumed, so nothing changed and the link is still
    // claimable by the same intent.
    expect(deps.provider.setPassword).not.toHaveBeenCalled();
    expect(deps.links.complete).not.toHaveBeenCalled();
    await expect(
      ceremony.complete(
        'PASSWORD_RECOVERY',
        STATE,
        PASSWORD,
        'idem-test-1',
        ORIGIN,
      ),
    ).resolves.toBeUndefined();
    expect(deps.sessions.revokeAll).toHaveBeenCalledTimes(3);
    expect(deps.provider.setPassword).toHaveBeenCalledTimes(1);
  });

  it('FR-016 an overlapping retry of the same intent that loses the completion reconciles and revokes', async () => {
    const { deps, ceremony } = recovery();
    deps.links.complete.mockResolvedValue(false);
    deps.links.claim
      .mockResolvedValueOnce({
        outcome: 'CLAIMED',
        userId: USER,
        linkId: 'link-1',
        generation: 1,
      })
      .mockResolvedValueOnce({
        outcome: 'REPLAYED',
        linkId: 'link-1',
        userId: USER,
      });
    await expect(
      ceremony.complete(
        'PASSWORD_RECOVERY',
        STATE,
        PASSWORD,
        'idem-test-1',
        ORIGIN,
      ),
    ).resolves.toBeUndefined();
    expect(deps.sessions.revokeAll).toHaveBeenCalledWith(USER);
    // The winning call of the same intent ends the provider sessions.
    expect(deps.revokeProviderSessions).not.toHaveBeenCalled();
  });
});

describe('ceremony digest and identity-scope session', () => {
  it('pkceChallenge is url-safe and digestsEqual rejects unequal lengths', () => {
    expect(pkceChallenge('verifier')).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(digestsEqual('aa', 'aabb')).toBe(false);
    expect(digestsEqual('aa', 'bb')).toBe(false);
  });

  it('uses the clock default and reports no narrowing when authority matches', async () => {
    const store = {
      beginLogin: jest.fn().mockResolvedValue('attempt'),
      create: jest.fn().mockResolvedValue({ handle: 'k1.h' }),
      revoke: jest.fn(),
    };
    const result = await createCeremonySession(
      {
        store,
        strategy: {
          validateProviderAccessToken: jest.fn().mockResolvedValue({
            userId: USER,
            tenant_id: 'tenant-1',
            role: 'teacher',
          }),
        },
        authenticator: {
          authenticate: jest.fn().mockResolvedValue({
            userId: USER,
            tenant_id: 'tenant-1',
            role: 'teacher',
          }),
        },
        gate: { assert: jest.fn() },
        lifetimes: { idleMs: 1000, absoluteMs: 2000, loginAttemptMs: 500 },
      } as never,
      'OAUTH',
      {
        ceremonyEnabled: true,
        authorizationPresent: false,
        presentedHandle: false,
        originAllowed: true,
        attemptWon: true,
        ceremonyUserId: USER,
      },
      { accessToken: 'at', refreshToken: 'rt' },
    );
    expect(result.absoluteExpiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(
      firstRequestAuthority(
        { userId: USER, tenantId: 'tenant-1', role: 'teacher' },
        { userId: USER, tenant_id: 'tenant-1', role: 'teacher' } as never,
      ).narrowed,
    ).toEqual([]);
  });

  it('binds a session with identity scope when the live principal has no tenant', async () => {
    const store = {
      beginLogin: jest.fn().mockResolvedValue('attempt'),
      create: jest.fn().mockResolvedValue({ handle: 'k1.h' }),
      revoke: jest.fn(),
    };
    const result = await createCeremonySession(
      {
        store,
        strategy: {
          validateProviderAccessToken: jest.fn().mockResolvedValue({
            userId: USER,
            role: 'teacher',
          }),
        },
        authenticator: {
          authenticate: jest
            .fn()
            .mockResolvedValue({ userId: USER, role: 'teacher' }),
        },
        gate: { assert: jest.fn() },
        lifetimes: { idleMs: 1000, absoluteMs: 2000, loginAttemptMs: 500 },
        now: () => NOW,
      } as never,
      'OAUTH',
      {
        ceremonyEnabled: true,
        authorizationPresent: false,
        presentedHandle: false,
        originAllowed: true,
        attemptWon: true,
        ceremonyUserId: USER,
      },
      { accessToken: 'at', refreshToken: 'rt' },
    );
    expect(result.handle).toBe('k1.h');
    expect(store.create.mock.calls[0][1]).toEqual({
      userId: USER,
      tenantId: null,
      scope: 'identity',
    });
  });
});

describe('ProviderCeremonyController origin and issued session', () => {
  it('404s when only one runtime is bound', async () => {
    const startOnly = new ProviderCeremonyController(
      { providerFlow: {} } as never,
      null,
    );
    await expect(
      startOnly.start({ ceremony: 'OAUTH', redirect: '/' }, {
        headers: {},
      } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    const callbackOnly = new ProviderCeremonyController(null, {
      policy: {},
    } as never);
    await expect(
      callbackOnly.callback(
        { ceremony: 'OAUTH', state: STATE, code: 'c', redirect: '/' },
        { headers: {} } as never,
        { set: jest.fn(), setHeader: jest.fn() } as never,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('starts without an Origin header', async () => {
    const providerFlow = {
      start: jest
        .fn()
        .mockResolvedValue({ authorizeUrl: 'https://idp.test/a' }),
    };
    const controller = new ProviderCeremonyController(
      { providerFlow } as never,
      { policy: {} } as never,
    );
    const result = await controller.start(
      { ceremony: 'OAUTH', redirect: '/' },
      { headers: {} } as never,
    );
    expect(result).toEqual({ authorize_url: 'https://idp.test/a' });
    expect(providerFlow.start).toHaveBeenCalledWith(
      'OAUTH',
      '/',
      '',
      undefined,
    );
  });

  it('returns the issued session on a successful callback', async () => {
    const absoluteExpiresAt = new Date(NOW + 10_000);
    const providerFlow = {
      callback: jest.fn().mockResolvedValue({
        handle: 'k1.handle',
        principal: { userId: USER, tenant_id: null, role: 'teacher' },
        absoluteExpiresAt,
      }),
    };
    const policy = {
      sessionCookie: jest.fn().mockReturnValue('cookie=1'),
      csrfToken: jest.fn().mockReturnValue('csrf-1'),
    };
    const res = { set: jest.fn(), setHeader: jest.fn() };
    const controller = new ProviderCeremonyController(
      {
        providerFlow,
        policy: {
          sessionHandle: () => null,
          assertAnonymousUnsafe: () => undefined,
        },
      } as never,
      {
        policy,
        idleMs: 5_000,
        subjectReference: BffSubjectReference.fromEnv({
          BFF_SUBJECT_REFERENCE_KEY: Buffer.alloc(32, 5).toString('base64url'),
        }),
      } as never,
    );
    const body = await controller.callback(
      { ceremony: 'OAUTH', state: STATE, code: 'c', redirect: '/' },
      { headers: { origin: ORIGIN }, rawHeaders: [], method: 'POST' } as never,
      res as never,
    );
    expect(body.csrfToken).toBe('csrf-1');
    // ADR-007 §7: the session answer is the subject reference and the CSRF
    // value only.
    expect(Object.keys(body).sort()).toEqual(['csrfToken', 'subjectReference']);
    expect(res.setHeader).toHaveBeenCalledWith('Set-Cookie', 'cookie=1');
    expect(providerFlow.callback).toHaveBeenCalledWith(
      expect.objectContaining({ origin: ORIGIN, verifier: '', flightKey: '' }),
      expect.anything(),
    );
  });
});
