import {
  consumeReleaseControlElevation,
  type ReleaseControlUse,
} from './release-control-elevation.helper';
import {
  RELEASE_CONTROL_ELEVATION_PURPOSE,
  RELEASE_CONTROL_ELEVATION_WINDOW_MS,
} from './session-elevation.policy';
import {
  platformOperatorAuthorityRead,
  liveReleaseOwnerGrantRead,
} from '../role-grants/role-grant.resolver';

jest.mock('../role-grants/role-grant.resolver', () => ({
  platformOperatorAuthorityRead: jest.fn(),
  liveReleaseOwnerGrantRead: jest.fn(),
}));

const operatorRead = jest.mocked(platformOperatorAuthorityRead);
const ownerRead = jest.mocked(liveReleaseOwnerGrantRead);

const NOW = new Date('2026-12-09T12:00:00.000Z');
const later = (ms: number) => new Date(NOW.getTime() + ms);
const USE: ReleaseControlUse = {
  userId: 'operator-1',
  sessionId: 'session-1',
  idempotencyKey: `sha256:${'a'.repeat(64)}`,
  evidenceDigest: `sha256:${'b'.repeat(64)}`,
};
const LIVE = { rows: [{ id: 'grant-1' }], complete: true };
const SESSION = {
  generation: 3,
  state: 'ACTIVE',
  principal_epoch: 5,
  idle_expires_at: later(60_000),
  absolute_expires_at: later(3_600_000),
  principal: { epoch: 5 },
};
const FACTOR = { provider_factor_id: 'factor-1', factor_version: 2 };

function transaction(
  overrides: {
    session?: unknown;
    factors?: unknown[];
    count?: number;
  } = {},
) {
  return {
    bff_sessions: {
      findUnique: jest
        .fn()
        .mockResolvedValue(
          'session' in overrides ? overrides.session : SESSION,
        ),
    },
    mfa_factor_bindings: {
      findMany: jest.fn().mockResolvedValue(overrides.factors ?? [FACTOR]),
    },
    session_elevations: {
      updateMany: jest.fn().mockResolvedValue({ count: overrides.count ?? 1 }),
    },
  };
}

const consume = (
  tx: unknown,
  use: unknown = USE,
  now: Date = NOW,
): Promise<boolean> =>
  consumeReleaseControlElevation(tx as never, use as never, now);

beforeEach(() => {
  jest.resetAllMocks();
  operatorRead.mockResolvedValue(LIVE as never);
  ownerRead.mockResolvedValue(LIVE as never);
});

describe('consumeReleaseControlElevation (ADR-007 amendment 4, ruling R1: single use)', () => {
  it('consumes and revokes exactly the elevation bound to this session, generation, factor, key and digest, inside the window', async () => {
    const tx = transaction();

    await expect(consume(tx)).resolves.toBe(true);

    expect(tx.bff_sessions.findUnique.mock.calls[0][0].where).toEqual({
      id: 'session-1',
      user_id: 'operator-1',
      tenant_id: null,
    });
    expect(operatorRead).toHaveBeenCalledWith(tx, {
      principalId: 'operator-1',
      now: NOW,
    });
    expect(ownerRead).toHaveBeenCalledWith(tx, {
      principalId: 'operator-1',
      now: NOW,
    });
    expect(tx.mfa_factor_bindings.findMany.mock.calls[0][0]).toMatchObject({
      where: { user_id: 'operator-1', status: 'ACTIVE' },
      take: 2,
    });
    expect(tx.session_elevations.updateMany).toHaveBeenCalledWith({
      where: {
        tenant_id: null,
        user_id: 'operator-1',
        session_id: 'session-1',
        session_generation: 3,
        OR: [{ factor_id: 'factor-1', factor_version: 2 }],
        purpose: RELEASE_CONTROL_ELEVATION_PURPOSE,
        bound_idempotency_key: USE.idempotencyKey,
        bound_evidence_digest: USE.evidenceDigest,
        revoked_at: null,
        consumed_at: null,
        granted_at: {
          lte: NOW,
          gt: new Date(NOW.getTime() - RELEASE_CONTROL_ELEVATION_WINDOW_MS),
        },
        expires_at: { gt: NOW },
      },
      data: { consumed_at: NOW, revoked_at: NOW },
    });
  });

  it('accepts either of the two current factors and no other', async () => {
    const second = { provider_factor_id: 'factor-2', factor_version: 9 };
    const tx = transaction({ factors: [FACTOR, second] });

    await consume(tx);

    expect(tx.session_elevations.updateMany.mock.calls[0][0].where.OR).toEqual([
      { factor_id: 'factor-1', factor_version: 2 },
      { factor_id: 'factor-2', factor_version: 9 },
    ]);
  });

  it.each([
    ['an empty principal', { ...USE, userId: '' }, NOW],
    ['a non-string principal', { ...USE, userId: 7 }, NOW],
    ['an empty session id', { ...USE, sessionId: '' }, NOW],
    ['a non-string session id', { ...USE, sessionId: null }, NOW],
    ['a malformed idempotency key', { ...USE, idempotencyKey: 'key-1' }, NOW],
    [
      'an upper-case evidence digest',
      { ...USE, evidenceDigest: `sha256:${'B'.repeat(64)}` },
      NOW,
    ],
    ['a missing evidence digest', { ...USE, evidenceDigest: undefined }, NOW],
    ['an invalid clock', USE, new Date(Number.NaN)],
  ])('refuses %s before reading anything', async (_label, use, now) => {
    const tx = transaction();

    await expect(consume(tx, use, now)).resolves.toBe(false);

    expect(tx.bff_sessions.findUnique).not.toHaveBeenCalled();
    expect(operatorRead).not.toHaveBeenCalled();
    expect(tx.session_elevations.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    ['no such platform session', null],
    ['a revoked session', { ...SESSION, state: 'REVOKED' }],
    ['a session whose principal is gone', { ...SESSION, principal: null }],
    ['a stale principal epoch', { ...SESSION, principal: { epoch: 6 } }],
    ['an idle expiry exactly now', { ...SESSION, idle_expires_at: NOW }],
    [
      'an absolute expiry in the past',
      { ...SESSION, absolute_expires_at: later(-1) },
    ],
  ])(
    'refuses %s without reading grants or spending',
    async (_label, session) => {
      const tx = transaction({ session });

      await expect(consume(tx)).resolves.toBe(false);

      expect(operatorRead).not.toHaveBeenCalled();
      expect(ownerRead).not.toHaveBeenCalled();
      expect(tx.session_elevations.updateMany).not.toHaveBeenCalled();
    },
  );

  it.each([
    [
      'an incomplete operator-grant read',
      'operator',
      { ...LIVE, complete: false },
    ],
    ['no live operator grant', 'operator', { rows: [], complete: true }],
    ['an incomplete release-owner read', 'owner', { ...LIVE, complete: false }],
    ['no live release-owner grant', 'owner', { rows: [], complete: true }],
  ])('refuses %s without spending', async (_label, which, read) => {
    const tx = transaction();
    (which === 'operator' ? operatorRead : ownerRead).mockResolvedValue(
      read as never,
    );

    await expect(consume(tx)).resolves.toBe(false);

    expect(tx.mfa_factor_bindings.findMany).not.toHaveBeenCalled();
    expect(tx.session_elevations.updateMany).not.toHaveBeenCalled();
  });

  it('refuses a principal with no active factor without spending', async () => {
    const tx = transaction({ factors: [] });

    await expect(consume(tx)).resolves.toBe(false);

    expect(tx.session_elevations.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    ['none matched (already consumed, or the other racer won)', 0],
    ['more than one matched', 2],
  ])('reports no spend when %s', async (_label, count) => {
    const tx = transaction({ count });

    await expect(consume(tx)).resolves.toBe(false);
  });
});
