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

const USER = '22222222-2222-4222-8222-222222222222';
const ORIGIN = 'https://portal.example.test';
const TOKEN = 'A'.repeat(43);
const INTENT = '33333333-3333-4333-8333-333333333333';
const PASSWORD = 'Correct-Horse-Battery-9!';

function harness(revokeBearerSessions = jest.fn().mockResolvedValue({})) {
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
    }),
    failClaim: jest.fn(),
    complete: jest.fn().mockResolvedValue(true),
  };
  const sessions = { revokeAll: jest.fn().mockResolvedValue(undefined) };
  const ceremony = new RecoveryCeremony({
    db: { $queryRaw: jest.fn() } as never,
    links: links as never,
    provider,
    sessions: sessions as never,
    revokeBearerSessions,
    signals: { emit: jest.fn() },
    origin: ORIGIN,
    now: () => 1_800_000_000_000,
  });
  return { ceremony, links, sessions, revokeBearerSessions };
}

const complete = (h: ReturnType<typeof harness>) =>
  h.ceremony.complete('PASSWORD_RECOVERY', TOKEN, PASSWORD, INTENT, ORIGIN);

describe('FR-016 password recovery revokes every session store', () => {
  it('FR-016 a completed recovery revokes the BFF sessions and the bearer sessions of the principal', async () => {
    const h = harness();
    await expect(complete(h)).resolves.toBeUndefined();
    expect(h.sessions.revokeAll).toHaveBeenCalledWith(USER);
    expect(h.revokeBearerSessions).toHaveBeenCalledTimes(1);
    expect(h.revokeBearerSessions).toHaveBeenCalledWith(USER);
  });

  it('FR-016 a failed bearer revocation is an outage (503), never a silent success', async () => {
    const h = harness(jest.fn().mockRejectedValue(new Error('db down')));
    await expect(complete(h)).rejects.toMatchObject({ status: 503 });
  });

  it('FR-016 a replay of the completed intent re-runs the bearer cutoff (lost response reconciles once)', async () => {
    const h = harness();
    h.links.claim.mockResolvedValueOnce({ outcome: 'REPLAYED', userId: USER });
    await expect(complete(h)).resolves.toBeUndefined();
    expect(h.revokeBearerSessions).toHaveBeenCalledWith(USER);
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
});
