/**
 * Feature 42 FR-015: the drain routes the owed provider-session revoke to the
 * bounded delete. The full retry, bound and dead letter run on the real drain
 * in auth/web-ceremonies/fr-016-recovery-followups.pglite.repo-contract.test.ts.
 */
import { Prisma } from '@prisma/client';
import { JobDrainService } from './job-drain.service';
import { operationPolicyFor } from './job-operation-policy';

const USER = '11111111-1111-4111-8111-111111111111';

describe('FR-015 drain dispatch of an owed provider revoke', () => {
  it('declares a bounded, re-runnable operation', () => {
    expect(operationPolicyFor('provider-session-revoke')).toMatchObject({
      maxAttempts: 3,
      external: false,
      provider: null,
      reconcile: 'rerun_idempotent',
    });
  });

  it('runs the bounded provider delete for the job payload', async () => {
    const prisma = { $executeRaw: jest.fn().mockResolvedValue(1) };
    const svc = new JobDrainService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const dispatch = (job: object) => svc['dispatch'](job as never);
    await expect(
      dispatch({
        id: 'job-1',
        name: 'provider-session-revoke',
        queue: 'provider-session-revoke',
        payload: { authUserId: USER, cutoffMs: 1_800_000_000_000 },
      }),
    ).resolves.toBe(1);
    const sql = prisma.$executeRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sql.sql).toContain('DELETE FROM auth.sessions');
    await expect(
      dispatch({
        id: 'job-2',
        name: 'provider-session-revoke',
        queue: 'provider-session-revoke',
        payload: { authUserId: 'nope' },
      }),
    ).rejects.toThrow('PROVIDER_SESSION_REVOKE_FAILED');
  });
});
