/**
 * Feature 42 FR-016 (BP-SESSION-REVOKE-001) sweep, INV-VERIFY-013: a password
 * CHANGE is fenced exactly like a recovery. Sessions (bearer cutoff, device
 * rows, BFF), elevations and trusted devices end BEFORE the provider write and
 * again after it, then every provider session of the identity ends; a fence
 * failure never reaches the provider write; a provider revoke failure leaves
 * the change complete because the cutoff on the session's authentication time
 * keeps refusing older sessions.
 */
import { Prisma } from '@prisma/client';
import { ALL_SESSIONS_REVOKED_TOKEN } from '../auth/session-tracking.helper';
import { changePasswordBehindFence } from './factor-removal-revocation.helper';

const USER = '11111111-1111-4111-8111-111111111111';
const TENANT = '44444444-4444-4444-8444-444444444444';

function world() {
  const tx = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    session_elevations: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    user_sessions: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue({}),
    },
    trusted_devices: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
    // FR-015: the fence records the owed provider revoke on the outbox.
    job_queue: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'owed-job' }),
    },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest
      .fn()
      .mockImplementation((sql: Prisma.Sql) =>
        Promise.resolve(
          sql.sql.includes('to_regprocedure') || sql.sql.includes('to_regclass')
            ? [{ installed: true }]
            : [{ epoch: 4 }],
        ),
      ),
  };
  const provider = {
    $executeRaw: jest.fn().mockResolvedValue(2),
    job_queue: {
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };
  const prisma = {
    ...provider,
    $transaction: jest.fn((work: (t: typeof tx) => unknown) => work(tx)),
  };
  const write = jest.fn().mockResolvedValue(undefined);
  return { tx, prisma, provider, write };
}

describe('FR-016 password change is fenced like recovery', () => {
  it('FR-016 password change: the fence commits before the provider write and again after it, then provider sessions end', async () => {
    const w = world();
    await changePasswordBehindFence(w.prisma as never, USER, w.write);
    const [first, second] = w.prisma.$transaction.mock.invocationCallOrder;
    const writtenAt = w.write.mock.invocationCallOrder[0];
    expect(first).toBeLessThan(writtenAt);
    expect(second).toBeGreaterThan(writtenAt);
    // Bearer cutoff (identity-wide), BFF epoch bump and trusted devices.
    expect(w.tx.user_sessions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: USER, session_token: ALL_SESSIONS_REVOKED_TOKEN },
      }),
    );
    expect(
      w.tx.$queryRaw.mock.calls.some((c) =>
        (c[0] as Prisma.Sql).sql.includes('bff_revoke_all'),
      ),
    ).toBe(true);
    expect(w.tx.trusted_devices.deleteMany).toHaveBeenCalledWith({
      where: { user_id: USER },
    });
    // Each fence owes the provider revoke, bounded by its own cutoff.
    expect(w.tx.job_queue.create).toHaveBeenCalledTimes(2);
    expect(w.tx.job_queue.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          queue: 'provider-session-revoke',
          tenant_id: null,
          payload: expect.objectContaining({
            authUserId: USER,
            keepSessionId: null,
          }),
        }),
      }),
    );
    expect(w.provider.$executeRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining('DELETE FROM auth.sessions WHERE user_id'),
        values: [USER],
      }),
    );
    expect(w.provider.$executeRaw.mock.invocationCallOrder[0]).toBeGreaterThan(
      second,
    );
  });

  it('FR-016 password change: a fence failure never reaches the provider write', async () => {
    const w = world();
    w.tx.user_sessions.updateMany.mockRejectedValueOnce(new Error('db down'));
    await expect(
      changePasswordBehindFence(w.prisma as never, USER, w.write),
    ).rejects.toThrow('db down');
    expect(w.write).not.toHaveBeenCalled();
    expect(w.provider.$executeRaw).not.toHaveBeenCalled();
  });

  it('FR-016 password change: a provider revoke failure leaves the change complete', async () => {
    const w = world();
    w.provider.$executeRaw.mockRejectedValueOnce(new Error('auth schema'));
    await expect(
      changePasswordBehindFence(w.prisma as never, USER, w.write),
    ).resolves.toBeUndefined();
    expect(w.write).toHaveBeenCalledTimes(1);
  });

  it('F05 decision 5: a change by the signed-in user keeps the session that made it', async () => {
    const w = world();
    const KEEP = '22222222-2222-4222-8222-222222222222';
    const BFF = '33333333-3333-4333-8333-333333333333';
    await changePasswordBehindFence(w.prisma as never, USER, w.write, {
      sessionToken: KEEP,
      bffSessionId: BFF,
    });
    // The password is written between the two fences; the provider sessions
    // end after the second fence (the order the controller spec used to pin).
    const [first, second] = w.prisma.$transaction.mock.invocationCallOrder;
    const writtenAt = w.write.mock.invocationCallOrder[0];
    expect(first).toBeLessThan(writtenAt);
    expect(second).toBeGreaterThan(writtenAt);
    expect(w.provider.$executeRaw.mock.invocationCallOrder[0]).toBeGreaterThan(
      second,
    );
    expect(w.tx.user_sessions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          session_token: { notIn: [ALL_SESSIONS_REVOKED_TOKEN, KEEP] },
        }),
      }),
    );
    expect(w.tx.job_queue.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          payload: expect.objectContaining({ keepSessionId: KEEP }),
        }),
      }),
    );
    expect(w.provider.$executeRaw).toHaveBeenCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining('AND id <>'),
        values: [USER, KEEP],
      }),
    );
  });

  it.each([
    [{ sessionToken: 'not-a-uuid', bffSessionId: null }],
    [{ sessionToken: '', bffSessionId: null }],
  ])(
    'F05 decision 5: an unproven caller session %p keeps nothing',
    async (keep) => {
      const w = world();
      await changePasswordBehindFence(w.prisma as never, USER, w.write, keep);
      expect(w.provider.$executeRaw).toHaveBeenCalledWith(
        expect.objectContaining({ values: [USER] }),
      );
    },
  );

  it('F05 decision 5: a malformed BFF session id keeps only the provider session', async () => {
    const w = world();
    const KEEP = '22222222-2222-4222-8222-222222222222';
    await changePasswordBehindFence(w.prisma as never, USER, w.write, {
      sessionToken: KEEP,
      bffSessionId: 'nope',
    });
    // Without a proven BFF session the epoch bump ends every BFF session.
    expect(
      w.tx.$queryRaw.mock.calls.some((c) =>
        (c[0] as Prisma.Sql).sql.includes('bff_revoke_all'),
      ),
    ).toBe(true);
  });

  it('FR-016 password change requires a user', async () => {
    const w = world();
    await expect(
      changePasswordBehindFence(w.prisma as never, '', w.write),
    ).rejects.toMatchObject({ status: 403 });
    expect(w.write).not.toHaveBeenCalled();
  });
});
