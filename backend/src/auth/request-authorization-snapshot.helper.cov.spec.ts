import {
  adoptCarriedSnapshot,
  carriedSnapshotOf,
  carrySnapshot,
  principalLivenessFailure,
  requestAuthorizationSnapshot,
  requireRequestSnapshot,
  resolveSnapshotPrincipal,
  SnapshotUnavailableError,
  type RequestAuthorizationSnapshot,
} from './request-authorization-snapshot.helper';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { verifyRequestBearer } from './supabase-token-verification.helper';
import { hasValidatedBffPrincipal } from './bff-request-intake.guard';

jest.mock('./supabase-token-verification.helper', () => ({
  verifyRequestBearer: jest.fn(),
}));
jest.mock('./bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: jest.fn(),
}));

const verify = verifyRequestBearer as jest.Mock;
const bff = hasValidatedBffPrincipal as jest.Mock;

const snap = (
  over: Record<string, unknown> = {},
): RequestAuthorizationSnapshot =>
  ({
    kind: 'request',
    subjectId: 'u1',
    profile: { status: 'active' },
    tenantState: null,
    sessionRevoked: false,
    ...over,
  }) as unknown as RequestAuthorizationSnapshot;

beforeEach(() => {
  jest.resetAllMocks();
  bff.mockReturnValue(false);
});

describe('resolveSnapshotPrincipal', () => {
  it('uses the validated BFF principal of this request and never reads the bearer', async () => {
    bff.mockReturnValue(true);
    await expect(
      resolveSnapshotPrincipal({
        user: { sub: 'u1', sessionId: 's1', iat: 5 },
      }),
    ).resolves.toEqual({
      subjectId: 'u1',
      sessionId: 's1',
      iat: 5,
      // FR-016: no amr, so the authentication time is the issue time.
      authenticatedAt: 5,
    });
    expect(await resolveSnapshotPrincipal({ user: { userId: 'u2' } })).toEqual({
      subjectId: 'u2',
      sessionId: null,
      iat: undefined,
    });
    expect(await resolveSnapshotPrincipal({})).toBeNull();
    expect(verify).not.toHaveBeenCalled();
  });

  it('falls back to an upstream-authenticated principal when no bearer is present', async () => {
    verify.mockResolvedValue({ status: 'absent' });
    expect(
      await resolveSnapshotPrincipal({ user: { sub: 'u3' } }),
    ).toMatchObject({ subjectId: 'u3' });
    expect(await resolveSnapshotPrincipal({})).toBeNull();
  });

  it('fails closed on an unverifiable bearer', async () => {
    verify.mockResolvedValue({ status: 'unverifiable' });
    await expect(
      resolveSnapshotPrincipal({ user: { sub: 'u1' } }),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('accepts only an authenticated-role token with a subject and ignores other claims as authority', async () => {
    verify.mockResolvedValue({
      status: 'verified',
      payload: {
        role: 'authenticated',
        sub: 'u9',
        session_id: 'sid',
        iat: 77,
        app_metadata: { role: 'admin' },
      },
    });
    expect(await resolveSnapshotPrincipal({})).toEqual({
      subjectId: 'u9',
      sessionId: 'sid',
      iat: 77,
      authenticatedAt: 77,
    });
    verify.mockResolvedValue({
      status: 'verified',
      payload: { role: 'authenticated', sub: 'u9', session_id: '', iat: 'x' },
    });
    expect(await resolveSnapshotPrincipal({})).toEqual({
      subjectId: 'u9',
      sessionId: null,
      iat: undefined,
    });
    for (const payload of [
      { role: 'anon', sub: 'u9' },
      { role: 'authenticated' },
      { role: 'authenticated', sub: '' },
      { role: 'authenticated', sub: 5 },
    ]) {
      verify.mockResolvedValue({ status: 'verified', payload });
      await expect(resolveSnapshotPrincipal({})).rejects.toMatchObject({
        status: 401,
      });
    }
  });
});

describe('requestAuthorizationSnapshot', () => {
  it('returns null for an unauthenticated request without reading anything', async () => {
    verify.mockResolvedValue({ status: 'absent' });
    expect(await requestAuthorizationSnapshot({} as never, {})).toBeNull();
  });

  it('returns the one snapshot already attached for the same subject', async () => {
    const request = {};
    const s = snap();
    attachSnapshot(request, s);
    await expect(
      requestAuthorizationSnapshot({} as never, request, {
        subjectId: 'u1',
        sessionId: null,
      }),
    ).resolves.toBe(s);
  });

  it('refuses a snapshot of a different subject and a core-only snapshot', async () => {
    const other = {};
    attachSnapshot(other, snap({ subjectId: 'someone-else' }));
    await expect(
      requestAuthorizationSnapshot({} as never, other, {
        subjectId: 'u1',
        sessionId: null,
      }),
    ).rejects.toMatchObject({ reason: 'subject_mismatch' });
    const core = {};
    attachSnapshot(core, snap({ kind: 'core' }));
    await expect(
      requestAuthorizationSnapshot({} as never, core, {
        subjectId: 'u1',
        sessionId: null,
      }),
    ).rejects.toBeInstanceOf(SnapshotUnavailableError);
  });

  it('adopts a snapshot carried on the principal instead of rebuilding it', async () => {
    const user = { sub: 'u1' };
    carrySnapshot(user, snap());
    const request = { user };
    const prisma = { profiles: { findUnique: jest.fn() } };
    const taken = await requestAuthorizationSnapshot(prisma as never, request, {
      subjectId: 'u1',
      sessionId: null,
    });
    expect(taken.subjectId).toBe('u1');
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(carriedSnapshotOf(user)).toBeDefined();
    expect(carriedSnapshotOf(null)).toBeUndefined();
    expect(carriedSnapshotOf('x')).toBeUndefined();
  });

  it('maps a failed read to a typed unavailable error', async () => {
    const prisma = new Proxy(
      {},
      {
        get: () => {
          throw new Error('db down');
        },
      },
    );
    await expect(
      requestAuthorizationSnapshot(
        prisma as never,
        {},
        { subjectId: 'u1', sessionId: null },
      ),
    ).rejects.toMatchObject({ reason: 'read_failed' });
  });
});

describe('adoptCarriedSnapshot / requireRequestSnapshot', () => {
  it('attaches a carried snapshot only when the subject matches', () => {
    const user = { sub: 'u1' };
    carrySnapshot(user, snap());
    const request = { user };
    expect(adoptCarriedSnapshot(request)?.subjectId).toBe('u1');
    expect(adoptCarriedSnapshot(request)?.subjectId).toBe('u1');
    const mismatch = { user: { sub: 'u2' } };
    carrySnapshot(mismatch.user, snap());
    expect(adoptCarriedSnapshot(mismatch)).toBeUndefined();
    expect(adoptCarriedSnapshot({ user: { sub: 'u1' } })).toBeUndefined();
    expect(adoptCarriedSnapshot({})).toBeUndefined();
  });

  it('ignores an attached core-only snapshot and fails closed when none is complete', () => {
    const core = {};
    attachSnapshot(core, snap({ kind: 'core' }));
    expect(adoptCarriedSnapshot(core)).toBeUndefined();
    expect(() => requireRequestSnapshot(core)).toThrow(
      SnapshotUnavailableError,
    );
    expect(() => requireRequestSnapshot({})).toThrow('incomplete');
    const ok = {};
    attachSnapshot(ok, snap());
    expect(requireRequestSnapshot(ok).subjectId).toBe('u1');
  });
});

describe('principalLivenessFailure', () => {
  it('reports disabled, tenant_inactive, session_revoked in that order and null for a live principal', () => {
    expect(principalLivenessFailure(snap())).toBeNull();
    expect(
      principalLivenessFailure(snap({ profile: { status: 'suspended' } })),
    ).toBe('disabled');
    expect(
      principalLivenessFailure(
        snap({
          profile: {},
          tenantState: { inactive: true },
          sessionRevoked: true,
        }),
      ),
    ).toBe('tenant_inactive');
    expect(principalLivenessFailure(snap({ sessionRevoked: true }))).toBe(
      'session_revoked',
    );
  });
});
