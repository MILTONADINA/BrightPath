import {
  claimLeasedJobs,
  fencedJobUpdate,
  heartbeatLease,
  JobLeaseLostError,
  leaseTokenHash,
} from './job-lease.helper';
import type { PrismaService } from '../prisma/prisma.service';

function txPrisma(tx: Record<string, unknown>) {
  return {
    ...tx,
    $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
      fn(tx),
    ),
  } as unknown as PrismaService;
}

describe('FR-002 / US-95.1 lease compare-and-set', () => {
  it('FR-002 claims due rows with SKIP LOCKED and hands each a fresh lease token', async () => {
    const leased = {
      id: 'j1',
      queue: 'email',
      attempts: 0,
      lease_token: '11111111-2222-3333-4444-555555555555',
    };
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ id: 'j1', tenant_id: 't1' }])
        .mockResolvedValueOnce([leased]),
    };
    const rows = await claimLeasedJobs(txPrisma(tx), {
      limit: 10,
      leaseMs: 60_000,
      claimedBy: 'w1',
    });
    expect(rows).toEqual([leased]);
    const selectSql = (
      tx.$queryRaw.mock.calls[0][0] as { strings: string[] }
    ).strings.join('?');
    expect(selectSql).toContain('FOR UPDATE SKIP LOCKED');
    const updateSql = (
      tx.$queryRaw.mock.calls[1][0] as { strings: string[] }
    ).strings.join('?');
    expect(updateSql).toContain('lease_token = gen_random_uuid()');
    expect(updateSql).toContain('COALESCE(effect_id, gen_random_uuid())');
  });

  it('FR-002 a losing concurrent claimant sees zero rows and holds no lease', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValueOnce([]) };
    await expect(
      claimLeasedJobs(txPrisma(tx), {
        limit: 10,
        leaseMs: 60_000,
        claimedBy: 'w2',
      }),
    ).resolves.toEqual([]);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('FR-002 a stale claimant cannot complete: JOB.LEASE.LOST and the row is untouched', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      job_queue: { update: jest.fn() },
    };
    await expect(
      fencedJobUpdate(
        txPrisma(tx),
        { id: 'j1', lease_token: 'stale' },
        { status: 'completed' },
      ),
    ).rejects.toBeInstanceOf(JobLeaseLostError);
    expect(tx.job_queue.update).not.toHaveBeenCalled();
    const sql = (
      tx.$queryRaw.mock.calls[0][0] as { strings: string[] }
    ).strings.join('?');
    expect(sql).toContain('lease_token =');
    expect(sql).toContain('lease_expires_at > now()');
  });

  it('FR-002 the current holder completes under its lease', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'j1' }]),
      job_queue: { update: jest.fn() },
    };
    await fencedJobUpdate(
      txPrisma(tx),
      { id: 'j1', lease_token: 'live' },
      { status: 'completed' },
    );
    expect(tx.job_queue.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'j1' },
        data: expect.objectContaining({ status: 'completed' }),
      }),
    );
  });

  it('FR-002 heartbeat extends only a live lease and never revives a lost one', async () => {
    const prisma = { $queryRaw: jest.fn().mockResolvedValueOnce([]) };
    await expect(
      heartbeatLease(
        prisma as never,
        { id: 'j1', lease_token: 'gone' },
        60_000,
      ),
    ).rejects.toBeInstanceOf(JobLeaseLostError);
  });

  it('FR-002 logs only a token hash prefix', () => {
    expect(leaseTokenHash('11111111-2222-3333-4444-555555555555')).toBe(
      '11111111',
    );
  });
});
