import { JobEffectReconcileService } from './job-effect-reconcile.service';
import { operationPolicyFor } from './job-operation-policy';

jest.mock('./job-operation-policy');

describe('JobEffectReconcileService', () => {
  const findMany = jest.fn();
  const updateMany = jest.fn();
  const prisma = { job_queue: { findMany, updateMany } };
  let svc: JobEffectReconcileService;
  const row = (over: object = {}) => ({
    id: 'j1',
    queue: 'q',
    tenant_id: 't1',
    effect_id: 'e1',
    attempts: 1,
    max_attempts: 3,
    ...over,
  });
  const reconciler = (r: jest.Mock) => ({ queue: 'q', reconcile: r });

  beforeEach(() => {
    jest.resetAllMocks();
    svc = new JobEffectReconcileService(prisma as never);
    (operationPolicyFor as jest.Mock).mockReturnValue({
      reconcile: 'reconciler',
    });
    updateMany.mockResolvedValue({ count: 1 });
  });

  it('register accepts only queues that declare a reconciler', () => {
    expect(() => svc.register(reconciler(jest.fn()) as never)).not.toThrow();
    (operationPolicyFor as jest.Mock).mockReturnValue({ reconcile: 'manual' });
    expect(() => svc.register(reconciler(jest.fn()) as never)).toThrow(
      'Queue q does not declare a reconciler',
    );
    (operationPolicyFor as jest.Mock).mockReturnValue(undefined);
    expect(() => svc.register(reconciler(jest.fn()) as never)).toThrow(
      'does not declare a reconciler',
    );
  });

  it('queries only indeterminate effects in bounded oldest-first batches', async () => {
    findMany.mockResolvedValue([]);
    await expect(svc.reconcilePending()).resolves.toEqual({
      examined: 0,
      applied: 0,
      retried: 0,
      failed: 0,
      manual: 0,
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { effect_state: 'indeterminate', effect_id: { not: null } },
        orderBy: { updated_at: 'asc' },
        take: 50,
      }),
    );
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('leaves rows without a reconciler or effect id for an operator', async () => {
    findMany.mockResolvedValue([
      row({ queue: 'other' }),
      row({ effect_id: null }),
    ]);
    svc.register(reconciler(jest.fn()) as never);
    await expect(svc.reconcilePending()).resolves.toMatchObject({
      examined: 2,
      manual: 2,
    });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('marks an applied effect completed with a tenant-scoped compare-and-set', async () => {
    const reconcile = jest.fn().mockResolvedValue('applied');
    svc.register(reconciler(reconcile) as never);
    findMany.mockResolvedValue([row()]);
    await expect(svc.reconcilePending()).resolves.toMatchObject({ applied: 1 });
    expect(reconcile).toHaveBeenCalledWith('e1', 't1');
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'j1', tenant_id: 't1', effect_state: 'indeterminate' },
      data: expect.objectContaining({
        status: 'completed',
        effect_state: 'reconciled',
        last_error: null,
      }),
    });
  });

  it('retries a not-applied effect while attempts remain, else dead-letters', async () => {
    const reconcile = jest.fn().mockResolvedValue('not_applied');
    svc.register(reconciler(reconcile) as never);
    findMany.mockResolvedValue([
      row({ attempts: 1 }),
      row({ id: 'j2', attempts: 3 }),
    ]);
    await expect(svc.reconcilePending()).resolves.toMatchObject({
      retried: 1,
      failed: 1,
    });
    expect(updateMany.mock.calls[0][0].data).toMatchObject({
      status: 'pending',
      effect_state: 'none',
    });
    expect(updateMany.mock.calls[1][0].where.id).toBe('j2');
    expect(updateMany.mock.calls[1][0].data).toMatchObject({
      status: 'failed',
      dead_letter_reason: 'EFFECT_NOT_APPLIED_EXHAUSTED',
      effect_state: 'reconciled',
      last_error: 'JOB.EFFECT.NOT_APPLIED',
    });
  });

  it('treats unknown outcomes and reconciler errors as manual, never as success', async () => {
    const reconcile = jest
      .fn()
      .mockResolvedValueOnce('unknown')
      .mockRejectedValueOnce(new Error('provider down'));
    svc.register(reconciler(reconcile) as never);
    findMany.mockResolvedValue([row(), row({ id: 'j2' })]);
    await expect(svc.reconcilePending()).resolves.toMatchObject({
      examined: 2,
      manual: 2,
      applied: 0,
    });
    expect(updateMany).not.toHaveBeenCalled();
  });
});
