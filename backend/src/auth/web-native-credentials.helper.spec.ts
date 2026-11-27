jest.mock('../common/capabilities/web-native-credentials.capabilities', () => ({
  ...jest.requireActual(
    '../common/capabilities/web-native-credentials.capabilities',
  ),
  hasWebNativeCredentialGrant: jest.fn(() => true),
}));
jest.mock('./bff-config.helper', () => ({
  ...jest.requireActual('./bff-config.helper'),
  loadBffConfig: jest.fn(),
  resolveBffKeyVersions: jest.fn(),
}));

import {
  BffConfigError,
  loadBffConfig,
  resolveBffKeyVersions,
} from './bff-config.helper';
import {
  createWebNativeCredentialsRuntime,
  deriveSessionRefKey,
  WebNativeCredentialsRefusal,
  WebNativeSessionService,
  type WebNativeCaller,
} from './web-native-credentials.helper';

const caller: WebNativeCaller = {
  userId: 'p',
  tenantId: 't-1',
  role: 'school_admin',
  sessionId: 's',
  generation: 0,
  handleDigest: 'd',
  providerSessionId: null,
};
const started = new Date('2026-01-01T00:00:00Z');

function db() {
  const audit = jest.fn().mockResolvedValue({});
  const tx = {
    bff_session_principals: { findUnique: jest.fn().mockResolvedValue(null) },
    bff_sessions: { findMany: jest.fn() },
    user_sessions: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          {
            id: 'd-1',
            session_token: 'tok',
            user_agent: 'UA',
            started_at: started,
            last_active_at: started,
            is_active: true,
            ended_at: null,
          },
        ]),
    },
    audit_logs: { create: audit },
  };
  return {
    audit,
    tx,
    prisma: {
      ...tx,
      profiles: {
        findFirst: jest.fn().mockResolvedValue({ id: 'q', tenant_id: 't-1' }),
      },
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    },
  };
}

describe('WebNativeSessionService other-principal listing with an owner grant', () => {
  it('reads the target sessions and writes the audit row in one transaction', async () => {
    const { prisma, audit, tx } = db();
    const svc = new WebNativeSessionService(
      prisma as never,
      Buffer.alloc(32, 1),
      3_600_000,
    );
    const out = await svc.list(caller, 'school_admin', {
      targetUserId: 'q',
      reason: '  incident 42 ',
    });
    expect(prisma.profiles.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'q', tenant_id: 't-1' } }),
    );
    expect(tx.user_sessions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ user_id: 'q', tenant_id: 't-1' }),
      }),
    );
    expect(tx.bff_sessions.findMany).not.toHaveBeenCalled();
    expect(audit).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't-1',
        user_id: 'p',
        action: 'SESSION_LIST_OTHER_PRINCIPAL',
        resource_id: 'q',
        changes: { reason: 'incident 42' },
      }),
    });
    expect(out.items).toHaveLength(1);
    expect(out.items[0]).toMatchObject({ current: false });
    expect(out.next_cursor).toBeNull();
  });

  it('requires a reason before any read of another principal', async () => {
    const { prisma, audit } = db();
    const svc = new WebNativeSessionService(
      prisma as never,
      Buffer.alloc(32, 1),
      3_600_000,
    );
    await expect(
      svc.list(caller, 'school_admin', { targetUserId: 'q', reason: '   ' }),
    ).rejects.toBeInstanceOf(WebNativeCredentialsRefusal);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
  });
});

describe('deriveSessionRefKey', () => {
  it('derives a 32-byte key distinct from, and deterministic in, the handle key', () => {
    const handle = Buffer.alloc(32, 7);
    const a = deriveSessionRefKey(handle);
    expect(a).toHaveLength(32);
    expect(a.equals(deriveSessionRefKey(handle))).toBe(true);
    expect(a.equals(handle)).toBe(false);
    expect(a.equals(deriveSessionRefKey(Buffer.alloc(32, 8)))).toBe(false);
  });
});

describe('createWebNativeCredentialsRuntime', () => {
  const bff = { policy: { sessionHandle: jest.fn() }, idleMs: 1000 } as never;
  const key = {
    id: 'k1',
    handleKey: Buffer.alloc(32, 2),
    encryptionKey: Buffer.alloc(32, 3),
  };

  it('is absent when the BFF runtime is absent', () => {
    expect(createWebNativeCredentialsRuntime({}, null, {} as never)).toBeNull();
    expect(loadBffConfig).not.toHaveBeenCalled();
  });

  it('builds the runtime from the active key and the list switch', () => {
    (loadBffConfig as jest.Mock).mockReturnValue({
      keys: { activeKeyId: 'k1' },
    });
    (resolveBffKeyVersions as jest.Mock).mockReturnValue([key]);
    const on = createWebNativeCredentialsRuntime(
      { BFF_SESSION_LIST_ENABLED: 'true' },
      bff,
      {} as never,
    );
    expect(on?.listEnabled).toBe(true);
    expect(on?.policy).toBe((bff as { policy: unknown }).policy);
    expect(on?.sessions).toBeInstanceOf(WebNativeSessionService);
    expect(
      createWebNativeCredentialsRuntime({}, bff, {} as never)?.listEnabled,
    ).toBe(false);
  });

  it('fails configuration when BFF keys or the active key are missing', () => {
    (loadBffConfig as jest.Mock).mockReturnValueOnce({ keys: null });
    expect(() =>
      createWebNativeCredentialsRuntime({}, bff, {} as never),
    ).toThrow(BffConfigError);
    (loadBffConfig as jest.Mock).mockReturnValueOnce({
      keys: { activeKeyId: 'k9' },
    });
    (resolveBffKeyVersions as jest.Mock).mockReturnValueOnce([key]);
    expect(() =>
      createWebNativeCredentialsRuntime({}, bff, {} as never),
    ).toThrow(BffConfigError);
  });
});
