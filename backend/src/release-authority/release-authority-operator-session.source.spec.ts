import { ReleaseControlOperatorSessionSource } from './release-authority-operator-session.source';
import { consumeReleaseControlElevation } from '../auth/web-credentials/release-control-elevation.helper';
import {
  RELEASE_CONTROL_ELEVATION_PURPOSE,
  RELEASE_CONTROL_ELEVATION_WINDOW_MS,
} from '../auth/web-credentials/session-elevation.policy';
import {
  platformOperatorAuthorityRead,
  liveReleaseOwnerGrantRead,
} from '../auth/role-grants/role-grant.resolver';

const mockActiveFactors = jest.fn();
jest.mock('../auth/web-ceremonies/mfa-binding.store', () => ({
  MfaBindingStore: jest.fn().mockImplementation(() => ({
    active: mockActiveFactors,
  })),
}));
jest.mock('../auth/web-credentials/release-control-elevation.helper', () => ({
  consumeReleaseControlElevation: jest.fn(),
}));
jest.mock('../auth/role-grants/role-grant.resolver', () => ({
  platformOperatorAuthorityRead: jest.fn(),
  liveReleaseOwnerGrantRead: jest.fn(),
}));

const operatorRead = jest.mocked(platformOperatorAuthorityRead);
const ownerRead = jest.mocked(liveReleaseOwnerGrantRead);
const spend = jest.mocked(consumeReleaseControlElevation);

const NOW_MS = Date.parse('2026-12-09T12:00:00.000Z');
const NOW = new Date(NOW_MS);
const at = (ms: number) => new Date(NOW_MS + ms);
const REFERENCE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const KEY = `sha256:${'a'.repeat(64)}`;
const DIGEST = `sha256:${'b'.repeat(64)}`;
const LIVE = { rows: [{ id: 'grant-1' }], complete: true };
const SESSION = {
  user_id: 'operator-1',
  tenant_id: null,
  generation: 3,
  state: 'ACTIVE',
  principal_epoch: 5,
  idle_expires_at: at(60_000),
  absolute_expires_at: at(3_600_000),
  principal: { epoch: 5 },
};
const ELEVATION = {
  tenant_id: null,
  user_id: 'operator-1',
  session_id: REFERENCE,
  session_generation: 3,
  purpose: RELEASE_CONTROL_ELEVATION_PURPOSE,
  factor_id: 'factor-1',
  factor_version: 2,
  granted_at: at(-60_000),
  expires_at: at(60_000),
  revoked_at: null,
  bound_idempotency_key: KEY,
  bound_evidence_digest: DIGEST,
};
const FACTOR = { providerFactorId: 'factor-1', factorVersion: 2 };

function database(overrides: { session?: unknown; elevation?: unknown } = {}) {
  const client = {
    bff_sessions: {
      findUnique: jest
        .fn()
        .mockResolvedValue(
          'session' in overrides ? overrides.session : SESSION,
        ),
    },
  };
  const db = {
    bff_sessions: client.bff_sessions,
    session_elevations: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          'elevation' in overrides ? overrides.elevation : ELEVATION,
        ),
    },
    mfa_factor_bindings: {},
    $transaction: jest.fn((work: (tx: unknown) => unknown) => work(client)),
  };
  return { db, client };
}

const source = (db: unknown) =>
  new ReleaseControlOperatorSessionSource(db as never, () => NOW_MS);

beforeEach(() => {
  jest.clearAllMocks();
  operatorRead.mockResolvedValue(LIVE as never);
  ownerRead.mockResolvedValue(LIVE as never);
  mockActiveFactors.mockResolvedValue([FACTOR]);
});

describe('ReleaseControlOperatorSessionSource.resolve (ADR-007 amendment 4, OD-RUNTIME-1/2)', () => {
  it('answers a session only from server-side rows, reporting the key and digest the operator bound in the step-up', async () => {
    const { db } = database();

    await expect(source(db).resolve(REFERENCE)).resolves.toEqual({
      principal: 'operator-1',
      owner: true,
      platform_operator: true,
      mfa_stepped_up: true,
      channel: 'BFF',
      csrf_verified: true,
      rate_limit_allowed: true,
      idempotency_key: KEY,
      evidence_digest: DIGEST,
    });

    expect(db.bff_sessions.findUnique.mock.calls[0][0].where).toEqual({
      id: REFERENCE,
      tenant_id: null,
    });
    expect(operatorRead).toHaveBeenCalledWith(db, {
      principalId: 'operator-1',
      now: NOW,
    });
    expect(ownerRead).toHaveBeenCalledWith(db, {
      principalId: 'operator-1',
      now: NOW,
    });
    expect(db.session_elevations.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: null,
        user_id: 'operator-1',
        session_id: REFERENCE,
        purpose: RELEASE_CONTROL_ELEVATION_PURPOSE,
        revoked_at: null,
        consumed_at: null,
      },
      orderBy: { granted_at: 'desc' },
    });
    expect(mockActiveFactors).toHaveBeenCalledWith('operator-1');
  });

  it.each([
    ['a bearer principal without a web session', undefined],
    ['a non-UUID reference', 'session-1'],
    ['a UUID with trailing text', `${REFERENCE}x`],
  ])('answers nothing for %s, without any read', async (_label, reference) => {
    const { db } = database();

    await expect(source(db).resolve(reference as never)).resolves.toBeNull();

    expect(db.bff_sessions.findUnique).not.toHaveBeenCalled();
  });

  it.each([
    ['no such platform session', null],
    ['a revoked session', { ...SESSION, state: 'REVOKED' }],
    ['a tenant session', { ...SESSION, tenant_id: 'tenant-a' }],
    ['a session whose principal is gone', { ...SESSION, principal: null }],
    ['a stale principal epoch', { ...SESSION, principal_epoch: 4 }],
    ['an idle expiry exactly now', { ...SESSION, idle_expires_at: NOW }],
    [
      'an absolute expiry in the past',
      { ...SESSION, absolute_expires_at: at(-1) },
    ],
  ])(
    'answers nothing for %s, without reading grants',
    async (_label, session) => {
      const { db } = database({ session });

      await expect(source(db).resolve(REFERENCE)).resolves.toBeNull();

      expect(operatorRead).not.toHaveBeenCalled();
      expect(db.session_elevations.findFirst).not.toHaveBeenCalled();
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
  ])(
    'answers nothing for %s, without reading any elevation',
    async (_label, which, read) => {
      const { db } = database();
      (which === 'operator' ? operatorRead : ownerRead).mockResolvedValue(
        read as never,
      );

      await expect(source(db).resolve(REFERENCE)).resolves.toBeNull();

      expect(db.session_elevations.findFirst).not.toHaveBeenCalled();
    },
  );

  it('does not consult the release-owner grant of a principal who is not a platform operator', async () => {
    const { db } = database();
    operatorRead.mockResolvedValue({ rows: [], complete: true } as never);

    await source(db).resolve(REFERENCE);

    expect(ownerRead).not.toHaveBeenCalled();
  });

  it.each([
    ['no unconsumed elevation', null],
    [
      'an elevation bound to no idempotency key',
      { ...ELEVATION, bound_idempotency_key: null },
    ],
    [
      'an elevation bound to no evidence digest',
      { ...ELEVATION, bound_evidence_digest: '' },
    ],
  ])(
    'answers nothing for %s, without reading factors',
    async (_label, elevation) => {
      const { db } = database({ elevation });

      await expect(source(db).resolve(REFERENCE)).resolves.toBeNull();

      expect(mockActiveFactors).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['a rotated session generation', { ...ELEVATION, session_generation: 2 }],
    [
      'a step-up at the end of the five-minute window',
      {
        ...ELEVATION,
        granted_at: at(-RELEASE_CONTROL_ELEVATION_WINDOW_MS),
        expires_at: at(60_000),
      },
    ],
    ['a stored expiry that has passed', { ...ELEVATION, expires_at: NOW }],
    ['a step-up dated in the future', { ...ELEVATION, granted_at: at(1) }],
    [
      'an elevation of another session',
      { ...ELEVATION, session_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' },
    ],
  ])('answers nothing for %s', async (_label, elevation) => {
    const { db } = database({ elevation });

    await expect(source(db).resolve(REFERENCE)).resolves.toBeNull();
  });

  it.each([
    [
      'the factor was replaced',
      [{ providerFactorId: 'factor-9', factorVersion: 2 }],
    ],
    [
      'the factor version moved',
      [{ providerFactorId: 'factor-1', factorVersion: 3 }],
    ],
    ['no factor is active', []],
  ])('answers nothing when %s since the step-up', async (_label, factors) => {
    const { db } = database();
    mockActiveFactors.mockResolvedValue(factors);

    await expect(source(db).resolve(REFERENCE)).resolves.toBeNull();
  });

  it('accepts the step-up when any one of the current factors is the one that proved it', async () => {
    const { db } = database();
    mockActiveFactors.mockResolvedValue([
      { providerFactorId: 'factor-9', factorVersion: 1 },
      FACTOR,
    ]);

    await expect(source(db).resolve(REFERENCE)).resolves.toMatchObject({
      principal: 'operator-1',
      mfa_stepped_up: true,
    });
  });
});

describe('ReleaseControlOperatorSessionSource.consume (single use, in the effect transaction)', () => {
  const BINDING = { idempotency_key: KEY, evidence_digest: DIGEST };

  it('spends inside the caller transaction when one is supplied, re-reading the session there', async () => {
    const { db } = database();
    const tx = {
      bff_sessions: { findUnique: jest.fn().mockResolvedValue(SESSION) },
    };
    spend.mockResolvedValue(true);

    await expect(
      source(db).consume(REFERENCE, BINDING as never, tx as never),
    ).resolves.toBe(true);

    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.bff_sessions.findUnique).not.toHaveBeenCalled();
    expect(tx.bff_sessions.findUnique).toHaveBeenCalledTimes(1);
    expect(spend).toHaveBeenCalledWith(
      tx,
      {
        userId: 'operator-1',
        sessionId: REFERENCE,
        idempotencyKey: KEY,
        evidenceDigest: DIGEST,
      },
      NOW,
    );
  });

  it('opens its own transaction when none is supplied and spends on that client', async () => {
    const { db, client } = database();
    spend.mockResolvedValue(true);

    await expect(source(db).consume(REFERENCE, BINDING as never)).resolves.toBe(
      true,
    );

    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(spend.mock.calls[0][0]).toBe(client);
  });

  it('reports the helper refusal unchanged', async () => {
    const { db } = database();
    spend.mockResolvedValue(false);

    await expect(source(db).consume(REFERENCE, BINDING as never)).resolves.toBe(
      false,
    );
  });

  it.each([
    ['a non-UUID reference', 'session-1', SESSION],
    [
      'a session that is no longer active',
      REFERENCE,
      { ...SESSION, state: 'REVOKED' },
    ],
  ])('spends nothing for %s', async (_label, reference, session) => {
    const { db } = database({ session });

    await expect(source(db).consume(reference, BINDING as never)).resolves.toBe(
      false,
    );

    expect(spend).not.toHaveBeenCalled();
  });
});
