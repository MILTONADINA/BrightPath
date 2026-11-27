import { Prisma } from '@prisma/client';
import { revokeAllUserSessions } from '../session-tracking.helper';

const USER = '11111111-1111-4111-8111-111111111111';
const TENANT = '44444444-4444-4444-8444-444444444444';

function fakeTx() {
  return {
    user_sessions: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue({}),
    },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn(),
  };
}
const statements = (mock: jest.Mock) =>
  mock.mock.calls.map((c) => (c[0] as Prisma.Sql).sql ?? String(c[0]));

describe('FR-016 suspension, offboarding, lockout and reset revoke BFF sessions too', () => {
  it('identity-wide revocation (suspension/lockout/sign-out everywhere) revokes all BFF sessions in the same transaction', async () => {
    const tx = fakeTx();
    tx.$queryRaw
      .mockResolvedValueOnce([{ installed: true }])
      .mockResolvedValueOnce([{ epoch: 5 }]);
    await revokeAllUserSessions(tx as never, USER, { transactionClient: true });
    expect(tx.user_sessions.updateMany).toHaveBeenCalled();
    expect(
      statements(tx.$queryRaw).some((s) =>
        s.includes('public.bff_revoke_all('),
      ),
    ).toBe(true);
  });

  it('tenant-scoped revocation (school actor offboarding) revokes only that tenant’s BFF sessions', async () => {
    const tx = fakeTx();
    tx.$queryRaw.mockResolvedValueOnce([{ installed: true }]);
    await revokeAllUserSessions(tx as never, USER, {
      tenantId: TENANT,
      transactionClient: true,
    });
    const sql = statements(tx.$executeRaw).find((s) =>
      s.includes('public.bff_sessions'),
    );
    expect(sql).toBeDefined();
    expect(sql).toContain("scope = 'tenant' AND tenant_id =");
    expect(
      statements(tx.$queryRaw).some((s) => s.includes('bff_revoke_all(')),
    ).toBe(false);
  });

  it('a BFF revocation failure fails the whole revocation (no partial success)', async () => {
    const tx = fakeTx();
    tx.$queryRaw
      .mockResolvedValueOnce([{ installed: true }])
      .mockResolvedValueOnce([{ epoch: 0 }]);
    await expect(
      revokeAllUserSessions(tx as never, USER, { transactionClient: true }),
    ).rejects.toThrow();
  });

  it('unrelated principal history is not deleted: revocation only updates and inserts', async () => {
    const tx = fakeTx();
    tx.$queryRaw.mockResolvedValueOnce([{ installed: false }]);
    await revokeAllUserSessions(tx as never, USER, { transactionClient: true });
    for (const sql of [
      ...statements(tx.$executeRaw),
      ...statements(tx.$queryRaw),
    ]) {
      expect(sql.toUpperCase()).not.toMatch(/\bDELETE\b/);
    }
  });

  it('a lost completion response reconciles: replaying the revocation is safe and terminal', async () => {
    const tx = fakeTx();
    tx.$queryRaw
      .mockResolvedValueOnce([{ installed: true }])
      .mockResolvedValueOnce([{ epoch: 6 }])
      .mockResolvedValueOnce([{ installed: true }])
      .mockResolvedValueOnce([{ epoch: 7 }]);
    await revokeAllUserSessions(tx as never, USER, { transactionClient: true });
    await expect(
      revokeAllUserSessions(tx as never, USER, { transactionClient: true }),
    ).resolves.toEqual({ count: 1 });
  });
});

describe('BP-SESSION-REVOKE-001 FR-016 recovery and suspension revoke sessions', () => {
  it('BP-SESSION-REVOKE-001 FR-016: identity and tenant revocation fence BFF sessions, delete no history, replay safely and fail whole on a bad acknowledgement', async () => {
    const all = fakeTx();
    all.$queryRaw
      .mockResolvedValueOnce([{ installed: true }])
      .mockResolvedValueOnce([{ epoch: 5 }]);
    await revokeAllUserSessions(all as never, USER, {
      transactionClient: true,
    });
    expect(
      statements(all.$queryRaw).some((s) =>
        s.includes('public.bff_revoke_all('),
      ),
    ).toBe(true);

    const tenant = fakeTx();
    tenant.$queryRaw.mockResolvedValueOnce([{ installed: true }]);
    await revokeAllUserSessions(tenant as never, USER, {
      tenantId: TENANT,
      transactionClient: true,
    });
    const sql = statements(tenant.$executeRaw).find((s) =>
      s.includes('public.bff_sessions'),
    );
    expect(sql).toContain("scope = 'tenant' AND tenant_id =");
    for (const s of [
      ...statements(all.$executeRaw),
      ...statements(all.$queryRaw),
      ...statements(tenant.$executeRaw),
    ]) {
      expect(s.toUpperCase()).not.toMatch(/\bDELETE\b/);
    }
    const replay = fakeTx();
    replay.$queryRaw
      .mockResolvedValueOnce([{ installed: true }])
      .mockResolvedValueOnce([{ epoch: 6 }])
      .mockResolvedValueOnce([{ installed: true }])
      .mockResolvedValueOnce([{ epoch: 7 }]);
    await revokeAllUserSessions(replay as never, USER, {
      transactionClient: true,
    });
    await expect(
      revokeAllUserSessions(replay as never, USER, { transactionClient: true }),
    ).resolves.toEqual({ count: 1 });
    const bad = fakeTx();
    bad.$queryRaw
      .mockResolvedValueOnce([{ installed: true }])
      .mockResolvedValueOnce([{ epoch: 0 }]);
    await expect(
      revokeAllUserSessions(bad as never, USER, { transactionClient: true }),
    ).rejects.toThrow();
  });
});
