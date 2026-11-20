/**
 * Feature 42 FR-006 (BP-SESSION-CREATE-001; AC BP-SESSION-CREATE-AC-001 and
 * BP-BLUEPRINT-0107-R01-AC-001): a session is created only after an enabled
 * ceremony and live principal resolution; credential-mode confusion,
 * fixation, wrong origin, concurrent creation and stale or swapped authority
 * issue nothing; narrowing between login and first request grants nothing.
 */
import { DomainException } from '../../common/errors/domain.exception';
import {
  createCeremonySession,
  firstRequestAuthority,
} from './ceremony-session.helper';
import {
  decideSessionCreation,
  requestCreationFacts,
  SessionCreationGate,
  type SessionCreationFacts,
} from './session-creation.gate';
import {
  CEREMONY_SIGNALS,
  type CeremonySignal,
} from './ceremony-signals.helper';

const USER = '33333333-3333-4333-8333-333333333333';
const OTHER = '44444444-4444-4444-8444-444444444444';
const TENANT = '55555555-5555-4555-8555-555555555555';

const ok: SessionCreationFacts = {
  ceremony: 'PASSWORD_LOGIN',
  ceremonyEnabled: true,
  authorizationPresent: false,
  presentedHandle: false,
  originAllowed: true,
  attemptWon: true,
  ceremonyUserId: USER,
  liveUserId: USER,
};

describe('FR-006 decideSessionCreation', () => {
  it('allows only when every rule holds', () => {
    expect(decideSessionCreation(ok)).toEqual({ allowed: true });
  });

  it.each([
    [{ ceremonyEnabled: false }, 'CEREMONY_DISABLED'],
    [{ authorizationPresent: true }, 'CREDENTIAL_MODE_CONFUSION'],
    [{ presentedHandle: true }, 'FIXATION'],
    [{ originAllowed: false }, 'WRONG_ORIGIN'],
    [{ attemptWon: false }, 'CONCURRENT_CREATION'],
    [{ liveUserId: null }, 'NO_LIVE_PRINCIPAL'],
    [{ liveUserId: OTHER }, 'PRINCIPAL_MISMATCH'],
  ])('denies %o as %s', (override, reason) => {
    expect(decideSessionCreation({ ...ok, ...override })).toEqual({
      allowed: false,
      reason,
    });
  });
});

describe('FR-006 request facts', () => {
  const policy = (handle: string | null | 'throw', originOk = true) => ({
    sessionHandle: jest.fn(() => {
      if (handle === 'throw') throw new Error('malformed');
      return handle;
    }),
    assertAnonymousUnsafe: jest.fn(() => {
      if (!originOk) throw new Error('origin');
    }),
  });
  const req = (headers: Record<string, string> = {}) => ({
    method: 'POST',
    headers,
    rawHeaders: [],
  });

  it('a planted pre-login handle is fixation, a malformed one too', () => {
    expect(
      requestCreationFacts(policy('k1.handle'), req() as never).presentedHandle,
    ).toBe(true);
    expect(
      requestCreationFacts(policy('throw'), req() as never).presentedHandle,
    ).toBe(true);
    expect(
      requestCreationFacts(policy(null), req() as never).presentedHandle,
    ).toBe(false);
  });

  it('an Authorization header is credential-mode confusion; a wrong origin is reported', () => {
    const facts = requestCreationFacts(
      policy(null, false),
      req({ authorization: 'Bearer x' }) as never,
    );
    expect(facts).toEqual({
      authorizationPresent: true,
      presentedHandle: false,
      originAllowed: false,
    });
  });
});

describe('FR-006 createCeremonySession', () => {
  function deps(liveUserId: string | null, authenticateFails = false) {
    const signals: CeremonySignal[] = [];
    const store = {
      beginLogin: jest.fn().mockResolvedValue('attempt'),
      create: jest
        .fn()
        .mockResolvedValue({ handle: 'k1.new-handle', binding: {} }),
      revoke: jest.fn().mockResolvedValue(true),
    };
    const strategy = {
      validateProviderAccessToken: jest.fn(async () => {
        if (liveUserId === null) throw new Error('revoked');
        return { userId: liveUserId, tenant_id: TENANT, role: 'school_admin' };
      }),
    };
    const authenticator = {
      authenticate: jest.fn(async () => {
        if (authenticateFails) throw new Error('narrowed');
        return { userId: USER, tenant_id: TENANT, role: 'school_admin' };
      }),
    };
    return {
      signals,
      store,
      strategy,
      authenticator,
      value: {
        store,
        strategy,
        authenticator,
        gate: new SessionCreationGate({ emit: (s) => signals.push(s) }),
        lifetimes: {
          idleMs: 3_600_000,
          absoluteMs: 43_200_000,
          loginAttemptMs: 300_000,
        },
        now: () => 1_800_000_000_000,
      },
    };
  }
  const facts = {
    ceremonyEnabled: true,
    authorizationPresent: false,
    presentedHandle: false,
    originAllowed: true,
    attemptWon: true,
    ceremonyUserId: USER,
  };
  const creds = { accessToken: 'a', refreshToken: 'r' };

  it('fixation is refused before any custody write', async () => {
    const d = deps(USER);
    await expect(
      createCeremonySession(
        d.value as never,
        'OAUTH',
        { ...facts, presentedHandle: true },
        creds,
      ),
    ).rejects.toBeInstanceOf(DomainException);
    expect(d.store.beginLogin).not.toHaveBeenCalled();
    expect(d.signals[0]).toMatchObject({
      signal: CEREMONY_SIGNALS.SESSION_DENIED,
      reason: 'FIXATION',
    });
  });

  it('credential-mode confusion emits credential_mode_rejected and writes nothing', async () => {
    const d = deps(USER);
    await expect(
      createCeremonySession(
        d.value as never,
        'OAUTH',
        { ...facts, authorizationPresent: true },
        creds,
      ),
    ).rejects.toBeInstanceOf(DomainException);
    expect(d.signals[0].signal).toBe(CEREMONY_SIGNALS.CREDENTIAL_MODE_REJECTED);
    expect(d.store.create).not.toHaveBeenCalled();
  });

  it('a swapped or unresolvable live principal never creates a session row', async () => {
    for (const live of [OTHER, null]) {
      const d = deps(live);
      await expect(
        createCeremonySession(d.value as never, 'OAUTH', facts, creds),
      ).rejects.toBeInstanceOf(DomainException);
      expect(d.store.create).not.toHaveBeenCalled();
    }
  });

  it('a session is always bound to a NEW handle, the live identity and server-derived scope', async () => {
    const d = deps(USER);
    const result = await createCeremonySession(
      d.value as never,
      'OAUTH',
      facts,
      creds,
    );
    expect(result.handle).toBe('k1.new-handle');
    expect(d.store.create).toHaveBeenCalledWith(
      'attempt',
      { userId: USER, tenantId: TENANT, scope: 'tenant' },
      creds,
      expect.any(Date),
      expect.any(Date),
    );
  });

  it('stale authority at the final live check revokes the new session and returns nothing', async () => {
    const d = deps(USER, true);
    await expect(
      createCeremonySession(d.value as never, 'OAUTH', facts, creds),
    ).rejects.toThrow('narrowed');
    expect(d.store.revoke).toHaveBeenCalledWith('k1.new-handle');
  });
});

describe('FR-006 first-request authority', () => {
  it('uses the live principal and reports narrowed tenant and role', () => {
    const live = { userId: USER, tenant_id: null, role: 'teacher' } as never;
    const result = firstRequestAuthority(
      { userId: USER, tenantId: TENANT, role: 'school_admin' },
      live,
    );
    expect(result.principal).toBe(live);
    expect(result.narrowed).toEqual(['TENANT_CHANGED', 'ROLE_CHANGED']);
  });

  it('a different subject on the first request is a hard failure', () => {
    expect(() =>
      firstRequestAuthority({ userId: USER, tenantId: TENANT, role: 'x' }, {
        userId: OTHER,
        tenant_id: TENANT,
        role: 'x',
      } as never),
    ).toThrow(DomainException);
  });
});

describe('BP-SESSION-CREATE-001 FR-006 session creation', () => {
  it('BP-SESSION-CREATE-001 FR-006: fixation, mode confusion, wrong origin, concurrency and stale authority issue no session and narrowing grants nothing', async () => {
    const mk = (live: string | null, fails = false) => {
      const store = {
        beginLogin: jest.fn().mockResolvedValue('attempt'),
        create: jest
          .fn()
          .mockResolvedValue({ handle: 'k1.new-handle', binding: {} }),
        revoke: jest.fn().mockResolvedValue(true),
      };
      const value = {
        store,
        strategy: {
          validateProviderAccessToken: jest.fn(async () => {
            if (live === null) throw new Error('x');
            return { userId: live, tenant_id: TENANT, role: 'school_admin' };
          }),
        },
        authenticator: {
          authenticate: jest.fn(async () => {
            if (fails) throw new Error('narrowed');
            return { userId: USER, tenant_id: TENANT, role: 'school_admin' };
          }),
        },
        gate: new SessionCreationGate({ emit: () => undefined }),
        lifetimes: {
          idleMs: 3_600_000,
          absoluteMs: 43_200_000,
          loginAttemptMs: 300_000,
        },
        now: () => 1_800_000_000_000,
      };
      return { store, value };
    };
    const facts = {
      ceremonyEnabled: true,
      authorizationPresent: false,
      presentedHandle: false,
      originAllowed: true,
      attemptWon: true,
      ceremonyUserId: USER,
    };
    const creds = { accessToken: 'a', refreshToken: 'r' };
    for (const bad of [
      { presentedHandle: true },
      { authorizationPresent: true },
      { originAllowed: false },
      { attemptWon: false },
      { ceremonyEnabled: false },
    ]) {
      const d = mk(USER);
      await expect(
        createCeremonySession(
          d.value as never,
          'OAUTH',
          { ...facts, ...bad },
          creds,
        ),
      ).rejects.toBeInstanceOf(DomainException);
      expect(d.store.create).not.toHaveBeenCalled();
    }
    const swapped = mk(OTHER);
    await expect(
      createCeremonySession(swapped.value as never, 'OAUTH', facts, creds),
    ).rejects.toBeInstanceOf(DomainException);
    expect(swapped.store.create).not.toHaveBeenCalled();
    const stale = mk(USER, true);
    await expect(
      createCeremonySession(stale.value as never, 'OAUTH', facts, creds),
    ).rejects.toThrow('narrowed');
    expect(stale.store.revoke).toHaveBeenCalledWith('k1.new-handle');
    const good = mk(USER);
    await createCeremonySession(good.value as never, 'OAUTH', facts, creds);
    expect(good.store.create).toHaveBeenCalledWith(
      'attempt',
      { userId: USER, tenantId: TENANT, scope: 'tenant' },
      creds,
      expect.any(Date),
      expect.any(Date),
    );
    const first = firstRequestAuthority(
      { userId: USER, tenantId: TENANT, role: 'school_admin' },
      { userId: USER, tenant_id: null, role: 'teacher' } as never,
    );
    expect(first.narrowed).toEqual(['TENANT_CHANGED', 'ROLE_CHANGED']);
  });
});
