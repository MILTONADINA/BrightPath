/**
 * Feature 42 FR-015 ("ambiguous provider logout reconciled") / FR-016: unit
 * branches of the owed provider revoke. The engine-level behaviour (the real
 * outbox migrations, the real drain, replay and bounds) is proved in
 * web-ceremonies/fr-016-recovery-followups.pglite.repo-contract.test.ts.
 */
import { Prisma } from '@prisma/client';
import {
  endProviderSessionsAndSettle,
  parseOwedProviderRevoke,
  recordProviderRevokeOwed,
  runOwedProviderRevoke,
  settleOwedProviderRevokes,
} from './provider-session-revoke-owed.helper';

const USER = '11111111-1111-4111-8111-111111111111';
const KEEP = '22222222-2222-4222-8222-222222222222';
const CUTOFF = 1_800_000_000_000;

function tx(installed: boolean) {
  return {
    $queryRaw: jest.fn().mockResolvedValue([{ installed }]),
    job_queue: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'job-1' }),
    },
  };
}

describe('FR-015 owed provider revoke', () => {
  it('records a global system job on the outbox, keyed per fence', async () => {
    const t = tx(true);
    await expect(
      recordProviderRevokeOwed(t as never, {
        authUserId: USER,
        cutoffMs: CUTOFF,
        keepSessionId: null,
      }),
    ).resolves.toBe('RECORDED');
    const probe = (t.$queryRaw.mock.calls[0][0] as Prisma.Sql).sql;
    expect(probe).toContain('job_queue_queue_check');
    expect(t.job_queue.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          queue: 'provider-session-revoke',
          tenant_id: null,
          organization_id: null,
          actor_user_id: null,
          dedupe_key: `provider-session-revoke:${USER}:${CUTOFF}:-`,
          payload: { authUserId: USER, cutoffMs: CUTOFF, keepSessionId: null },
        }),
      }),
    );
  });

  it('is NOT_INSTALLED, never a silent success, where the outbox is not migrated', async () => {
    const t = tx(false);
    await expect(
      recordProviderRevokeOwed(t as never, {
        authUserId: USER,
        cutoffMs: CUTOFF,
        keepSessionId: KEEP,
      }),
    ).resolves.toBe('NOT_INSTALLED');
    expect(t.job_queue.create).not.toHaveBeenCalled();
  });

  it('a probe that answers nothing usable is NOT_INSTALLED', async () => {
    const t = tx(true);
    t.$queryRaw.mockResolvedValue(null);
    await expect(
      recordProviderRevokeOwed(t as never, {
        authUserId: USER,
        cutoffMs: CUTOFF,
        keepSessionId: null,
      }),
    ).resolves.toBe('NOT_INSTALLED');
  });

  it.each([
    [null],
    ['text'],
    [{ authUserId: 'not-a-uuid', cutoffMs: CUTOFF }],
    [{ authUserId: USER, cutoffMs: 1.5 }],
    [{ authUserId: USER, cutoffMs: '1' }],
    [{ authUserId: USER, cutoffMs: CUTOFF, keepSessionId: 'x' }],
    [{ authUserId: USER, cutoffMs: CUTOFF, keepSessionId: 7 }],
  ])('refuses a malformed payload %p by error class only', (payload) => {
    expect(() => parseOwedProviderRevoke(payload)).toThrow(
      new Error('PROVIDER_SESSION_REVOKE_FAILED'),
    );
  });

  it('parses a payload with and without a kept session', () => {
    expect(
      parseOwedProviderRevoke({ authUserId: USER, cutoffMs: CUTOFF }),
    ).toEqual({ authUserId: USER, cutoffMs: CUTOFF, keepSessionId: null });
    expect(
      parseOwedProviderRevoke({
        authUserId: USER,
        cutoffMs: CUTOFF,
        keepSessionId: KEEP,
      }),
    ).toEqual({ authUserId: USER, cutoffMs: CUTOFF, keepSessionId: KEEP });
  });

  it('the provider delete is bounded by the fence and keeps the kept session', async () => {
    const db = { $executeRaw: jest.fn().mockResolvedValue(3) };
    await expect(
      runOwedProviderRevoke(db as never, {
        authUserId: USER,
        cutoffMs: CUTOFF,
        keepSessionId: KEEP,
      }),
    ).resolves.toBe(3);
    const sql = db.$executeRaw.mock.calls[0][0] as Prisma.Sql;
    // A global job: the delete must stay scoped to its own identity.
    expect(sql.sql).toContain('WHERE user_id = ');
    expect(sql.sql).toContain('created_at <= to_timestamp');
    expect(sql.sql).toContain('id <>');
    expect(sql.values).toEqual([USER, CUTOFF, KEEP, KEEP]);
  });

  it('a provider fault surfaces as one error class, with no identifier', async () => {
    const db = {
      $executeRaw: jest.fn().mockRejectedValue(new Error(`denied ${USER}`)),
    };
    await expect(
      runOwedProviderRevoke(db as never, {
        authUserId: USER,
        cutoffMs: CUTOFF,
        keepSessionId: null,
      }),
    ).rejects.toThrow(new Error('PROVIDER_SESSION_REVOKE_FAILED'));
  });

  it('settles only pending owed jobs of the identity, compare-and-set', async () => {
    const prisma = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      job_queue: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'job-1', payload: { authUserId: USER, cutoffMs: CUTOFF } },
          { id: 'job-2', payload: { authUserId: USER, cutoffMs: CUTOFF + 1 } },
        ]),
        updateMany: jest
          .fn()
          .mockResolvedValueOnce({ count: 1 })
          .mockResolvedValueOnce({ count: 0 }),
      },
    };
    await expect(
      settleOwedProviderRevokes(prisma as never, USER),
    ).resolves.toBe(1);
    expect(prisma.job_queue.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          queue: 'provider-session-revoke',
          tenant_id: null,
          status: 'pending',
          dedupe_key: { startsWith: `provider-session-revoke:${USER}:` },
        },
      }),
    );
    expect(prisma.job_queue.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'job-1', tenant_id: null, status: 'pending' },
      }),
    );
  });

  it('the immediate revoke ends the sessions and tolerates a settle failure', async () => {
    const prisma = {
      $executeRaw: jest.fn().mockResolvedValue(2),
      job_queue: {
        findMany: jest.fn().mockRejectedValue(new Error('db down')),
        updateMany: jest.fn(),
      },
    };
    await expect(
      endProviderSessionsAndSettle(prisma as never, USER),
    ).resolves.toBeUndefined();
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('the immediate revoke reports a provider failure to its caller', async () => {
    const prisma = {
      $executeRaw: jest.fn().mockRejectedValue(new Error('auth schema')),
      job_queue: { findMany: jest.fn(), updateMany: jest.fn() },
    };
    await expect(
      endProviderSessionsAndSettle(prisma as never, USER),
    ).rejects.toThrow('auth schema');
    expect(prisma.job_queue.findMany).not.toHaveBeenCalled();
  });
});
