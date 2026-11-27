import {
  DECLARED_UNIMPLEMENTED_OPERATIONS,
  isIndeterminateError,
  JOB_OPERATION_POLICIES,
  nextAttemptAt,
  operationPolicyFor,
} from './job-operation-policy';
import { JobEffectReconcileService } from './job-effect-reconcile.service';
import type { PrismaService } from '../prisma/prisma.service';

describe('FR-005 operation-specific retry and reconciliation', () => {
  it('FR-005 every catalogued operation declares attempts, backoff, lease and reconcile kind', () => {
    for (const p of Object.values(JOB_OPERATION_POLICIES)) {
      expect(p.maxAttempts).toBeGreaterThan(0);
      expect(p.leaseMs).toBeGreaterThan(0);
      expect(['rerun_idempotent', 'manual', 'reconciler']).toContain(
        p.reconcile,
      );
      expect(p.external ? p.reconcile !== 'rerun_idempotent' : true).toBe(true);
    }
    expect(operationPolicyFor('email')?.external).toBe(true);
    expect(operationPolicyFor('file-scan')).toBeNull();
    expect(DECLARED_UNIMPLEMENTED_OPERATIONS).toContain('file-purge');
  });

  it('FR-005 backoff differs by operation', () => {
    const now = new Date('2026-11-10T00:00:00Z');
    expect(
      nextAttemptAt(JOB_OPERATION_POLICIES.email, 3, now, () => 1).getTime() -
        now.getTime(),
    ).toBe(8000);
    expect(
      nextAttemptAt(JOB_OPERATION_POLICIES.sms, 3, now, () => 1).getTime() -
        now.getTime(),
    ).toBe(5000);
  });

  it('FR-005 a timeout is indeterminate, never success', () => {
    const t = new Error('request timed out');
    expect(isIndeterminateError(t)).toBe(true);
    expect(isIndeterminateError(new Error('invalid recipient'))).toBe(false);
  });

  it('FR-005 an indeterminate effect without a reconciler stays for manual reconcile', async () => {
    const prisma = {
      job_queue: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            {
              id: 'j1',
              queue: 'email',
              tenant_id: 't1',
              effect_id: 'e1',
              attempts: 1,
              max_attempts: 3,
            },
          ]),
        updateMany: jest.fn(),
      },
    };
    const svc = new JobEffectReconcileService(
      prisma as unknown as PrismaService,
    );
    await expect(svc.reconcilePending()).resolves.toMatchObject({
      examined: 1,
      manual: 1,
    });
    expect(prisma.job_queue.updateMany).not.toHaveBeenCalled();
    expect(() =>
      svc.register({ queue: 'email', reconcile: jest.fn() }),
    ).toThrow();
  });
});
