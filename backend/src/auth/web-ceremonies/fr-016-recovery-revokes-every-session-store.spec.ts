/**
 * Feature 42 FR-016 (BP-SESSION-REVOKE-001, AC BP-BLUEPRINT-0124-R01-AC-001)
 * and feature 05 FR-003 / edge case "the winner gets one coherent session
 * rotation and all other sessions end": a completed password recovery revokes
 * the principal's sessions on EVERY session store, the BFF (portal cookie)
 * store and the bearer (native) store, so a native token issued before the
 * reset is refused at its next protected boundary. PR #535 review thread.
 */
import {
  ALL_SESSIONS_REVOKED_TOKEN,
  isSessionRevoked,
  revokeAllUserSessions,
} from '../session-tracking.helper';
import type { WebCeremonyProviderPort } from './ceremony-provider.port';
import { RecoveryCeremony } from './recovery-ceremony.helper';
import { createWebCeremoniesRuntime } from './web-ceremonies.runtime';

const USER = '22222222-2222-4222-8222-222222222222';
const ORIGIN = 'https://portal.example.test';
const TOKEN = 'A'.repeat(43);
const INTENT = '33333333-3333-4333-8333-333333333333';
const PASSWORD = 'Correct-Horse-Battery-9!';

function harness(
  revokeBearerSessions = jest.fn().mockResolvedValue({}),
  revokeProviderSessions = jest.fn().mockResolvedValue(2),
  reconcileProviderSessions = jest.fn().mockResolvedValue(0),
) {
  const provider: jest.Mocked<WebCeremonyProviderPort> = {
    setPassword: jest.fn().mockResolvedValue(undefined),
    verifyPassword: jest.fn(),
    deliverLink: jest.fn(),
    enrollTotp: jest.fn(),
    verifyTotp: jest.fn(),
    removeFactor: jest.fn(),
  };
  const links = {
    issue: jest.fn(),
    claim: jest.fn().mockResolvedValue({
      outcome: 'CLAIMED',
      linkId: 'link-1',
      userId: USER,
      generation: 1,
    }),
    failClaim: jest.fn(),
    complete: jest.fn().mockResolvedValue(true),
  };
  const sessions = { revokeAll: jest.fn().mockResolvedValue(undefined) };
  const signals = { emit: jest.fn() };
  const ceremony = new RecoveryCeremony({
    db: { $queryRaw: jest.fn() } as never,
    links: links as never,
    provider,
    sessions: sessions as never,
    revokeBearerSessions,
    revokeProviderSessions,
    reconcileProviderSessions,
    signals,
    origin: ORIGIN,
    now: () => 1_800_000_000_000,
  });
  return {
    ceremony,
    links,
    sessions,
    revokeBearerSessions,
    revokeProviderSessions,
    reconcileProviderSessions,
    signals,
  };
}

const complete = (h: ReturnType<typeof harness>) =>
  h.ceremony.complete('PASSWORD_RECOVERY', TOKEN, PASSWORD, INTENT, ORIGIN);

describe('FR-016 password recovery revokes every session store', () => {
  it.each(['fence', 'provider'])(
    'a superseded %s cleanup remains a lost claim, not a reusable lease',
    async (failure) => {
      const h = harness();
      h.links.failClaim.mockResolvedValue('SUPERSEDED');
      if (failure === 'fence')
        h.revokeBearerSessions.mockRejectedValue(new Error('delayed failure'));
      else
        h.ceremony['deps'].provider.setPassword = jest
          .fn()
          .mockRejectedValue(new Error('delayed failure'));
      await expect(complete(h)).rejects.toMatchObject({
        code: 'AUTH.CEREMONY.LINK_INVALID',
      });
      expect(h.links.failClaim).toHaveBeenCalledWith(
        'link-1',
        1_800_000_000_000,
        INTENT,
        1,
      );
      expect(h.links.complete).not.toHaveBeenCalled();
    },
  );

  it('FR-016 a completed recovery revokes the BFF sessions and the bearer sessions of the principal', async () => {
    const h = harness();
    await expect(complete(h)).resolves.toBeUndefined();
    expect(h.sessions.revokeAll).toHaveBeenCalledWith(USER);
    // Once before the password change (the fence) and once after it (a
    // session signed in with the old password meanwhile ends too).
    expect(h.revokeBearerSessions).toHaveBeenCalledTimes(2);
    expect(h.revokeBearerSessions).toHaveBeenCalledWith(USER);
  });

  it('FR-016 the cutoff and the BFF revocation commit before the password is changed', async () => {
    const h = harness();
    const setPassword = h.ceremony['deps'].provider.setPassword as jest.Mock;
    await expect(complete(h)).resolves.toBeUndefined();
    const passwordAt = setPassword.mock.invocationCallOrder[0];
    expect(h.sessions.revokeAll.mock.invocationCallOrder[0]).toBeLessThan(
      passwordAt,
    );
    expect(h.revokeBearerSessions.mock.invocationCallOrder[0]).toBeLessThan(
      passwordAt,
    );
    expect(h.links.complete.mock.invocationCallOrder[0]).toBeGreaterThan(
      h.revokeBearerSessions.mock.invocationCallOrder[1],
    );
  });

  it('FR-016 a fence that fails never changes the password and never consumes the link', async () => {
    const h = harness(jest.fn().mockRejectedValue(new Error('db down')));
    await expect(complete(h)).rejects.toMatchObject({ status: 503 });
    expect(h.ceremony['deps'].provider.setPassword).not.toHaveBeenCalled();
    expect(h.links.complete).not.toHaveBeenCalled();
    expect(h.links.failClaim).toHaveBeenCalledWith(
      'link-1',
      1_800_000_000_000,
      INTENT,
      1,
    );
  });

  it('FR-016 a completed recovery ends every provider session of the identity, unrecorded native ones included', async () => {
    const h = harness();
    await expect(complete(h)).resolves.toBeUndefined();
    expect(h.revokeProviderSessions).toHaveBeenCalledTimes(1);
    expect(h.revokeProviderSessions).toHaveBeenCalledWith(USER);
    expect(h.signals.emit).not.toHaveBeenCalled();
  });

  it('FR-016 a failed provider revocation completes with a pending signal: the authentication-time cutoff holds', async () => {
    const h = harness(undefined, jest.fn().mockRejectedValue(new Error('x')));
    await expect(complete(h)).resolves.toBeUndefined();
    expect(h.revokeBearerSessions).toHaveBeenCalledWith(USER);
    expect(h.signals.emit).toHaveBeenCalledWith({
      signal: 'ceremony provider revocation pending',
      ceremony: 'PASSWORD_RECOVERY',
      reason: 'PROVIDER_REVOCATION_FAILED',
      ref: 'link-1',
    });
  });

  it('FR-016 a failed bearer revocation is an outage (503), never a silent success', async () => {
    const h = harness(jest.fn().mockRejectedValue(new Error('db down')));
    await expect(complete(h)).rejects.toMatchObject({ status: 503 });
  });

  it('FR-016 a replay of the completed intent reconciles once and never ends the session opened after recovery', async () => {
    const h = harness();
    h.links.claim.mockResolvedValueOnce({ outcome: 'REPLAYED', userId: USER });
    await expect(complete(h)).resolves.toBeUndefined();
    // The link is consumed only after both fences committed, so a replay has
    // nothing left to fence; a fence now would end the recovered user's new
    // session (the original version of this case asserted the opposite).
    expect(h.revokeBearerSessions).not.toHaveBeenCalled();
    expect(h.sessions.revokeAll).not.toHaveBeenCalled();
    expect(h.revokeProviderSessions).not.toHaveBeenCalled();
    expect(h.ceremony['deps'].provider.setPassword).not.toHaveBeenCalled();
    // FR-015: it does retry the provider revokes the fences left owed; that
    // retry is bounded by each fence's cutoff (PGlite follow-up cases).
    expect(h.reconcileProviderSessions).toHaveBeenCalledTimes(1);
    expect(h.reconcileProviderSessions).toHaveBeenCalledWith(USER);
    expect(h.signals.emit).not.toHaveBeenCalled();
  });

  it('FR-015 a replay whose owed provider revoke fails again still succeeds, with a pending signal', async () => {
    const h = harness(
      undefined,
      undefined,
      jest.fn().mockRejectedValue(new Error('provider down')),
    );
    h.links.claim.mockResolvedValueOnce({
      outcome: 'REPLAYED',
      linkId: 'link-1',
      userId: USER,
    });
    await expect(complete(h)).resolves.toBeUndefined();
    expect(h.signals.emit).toHaveBeenCalledWith({
      signal: 'ceremony provider revocation pending',
      ceremony: 'PASSWORD_RECOVERY',
      reason: 'PROVIDER_REVOCATION_FAILED',
      ref: 'link-1',
    });
    expect(h.revokeBearerSessions).not.toHaveBeenCalled();
  });

  it('FR-016 an invalid link revokes nothing', async () => {
    const h = harness();
    h.links.claim.mockResolvedValueOnce({
      outcome: 'INVALID',
      reason: 'EXPIRED',
      linkId: 'link-1',
    });
    await expect(complete(h)).rejects.toMatchObject({ status: 400 });
    expect(h.revokeBearerSessions).not.toHaveBeenCalled();
  });
});

describe('FR-016 the bearer cutoff the runtime wires is identity-wide', () => {
  /** In-memory user_sessions rows; enough for the cutoff write and read. */
  function sessionStore() {
    const rows: Array<Record<string, unknown>> = [];
    const store = {
      user_sessions: {
        updateMany: jest.fn(async () => ({ count: 0 })),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          rows.push(data);
          return data;
        }),
        findMany: jest.fn(async () => rows),
      },
      $executeRaw: jest.fn(async () => 0),
      $queryRaw: jest.fn(async () => [{ installed: false }]),
      trusted_devices: { deleteMany: jest.fn(async () => ({ count: 1 })) },
    };
    return { store, rows };
  }

  it('FR-016 revokeAllUserSessions without a tenant writes the all-tenant cutoff that refuses an older native token', async () => {
    const { store, rows } = sessionStore();
    const now = new Date('2027-01-01T00:00:00Z');
    await revokeAllUserSessions(store as never, USER, {
      now,
      transactionClient: true,
    });
    expect(rows).toEqual([
      expect.objectContaining({
        user_id: USER,
        tenant_id: null,
        session_token: ALL_SESSIONS_REVOKED_TOKEN,
      }),
    ]);
    const issuedBefore = now.getTime() / 1000 - 60;
    await expect(
      isSessionRevoked(
        store as never,
        USER,
        'native-session',
        issuedBefore,
        'any-tenant',
      ),
    ).resolves.toBe(true);
  });

  it('FR-016 the runtime recovery ceremony wires the bearer cutoff to revokeAllUserSessions for the recovering principal', async () => {
    const { store, rows } = sessionStore();
    const prisma = {
      ...store,
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(store)),
    };
    const runtime = createWebCeremoniesRuntime(
      {
        BFF_WEB_SESSION_ENABLED: 'true',
        BFF_CEREMONIES_ENABLED: 'true',
        BFF_PORTAL_ORIGIN: ORIGIN,
        BFF_SESSION_ACTIVE_KEY_ID: 'v1',
        BFF_SESSION_KEYS: 'v1',
        BFF_HANDLE_KEY_V1: Buffer.alloc(32, 1).toString('base64url'),
        BFF_ENCRYPTION_KEY_V1: Buffer.alloc(32, 2).toString('base64url'),
        BFF_IDLE_TIMEOUT_SECONDS: '1800',
        BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
      },
      { policy: {} } as never,
      prisma as never,
    );
    // The production dependency, not a test double, is what runs here.
    await runtime!.recovery['deps'].revokeBearerSessions(USER);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    // Deny by default: a recovered credential's trusted devices end with it,
    // in the same fence transaction.
    expect(store.trusted_devices.deleteMany).toHaveBeenCalledWith({
      where: { user_id: USER },
    });
    // ...and the production provider dependency ends every GoTrue session.
    await runtime!.recovery['deps'].revokeProviderSessions(USER);
    expect(store.$executeRaw).toHaveBeenLastCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining('DELETE FROM auth.sessions WHERE user_id'),
        values: [USER],
      }),
    );
    expect(rows).toEqual([
      expect.objectContaining({
        user_id: USER,
        tenant_id: null,
        session_token: ALL_SESSIONS_REVOKED_TOKEN,
        is_active: false,
      }),
    ]);
  });
});
