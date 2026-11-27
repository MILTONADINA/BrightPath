import { Logger } from '@nestjs/common';
import { logSubscriptionPlanDeletion } from './finance-platform-audit.helper';

describe('logSubscriptionPlanDeletion', () => {
  afterEach(() => jest.restoreAllMocks());

  it('logs plan id and actor when no tenant exists, and writes no audit row', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const tx: any = { audit_logs: { create: jest.fn() } };

    await logSubscriptionPlanDeletion(
      tx,
      undefined,
      'user-1',
      'plan-9',
      'Gold',
    );

    expect(tx.audit_logs.create).not.toHaveBeenCalled();
    const message = String(warn.mock.calls[0][0]);
    expect(message).toContain('plan-9');
    expect(message).toContain('user-1');
  });

  it('writes a tenant audit row on the given transaction when a tenant exists', async () => {
    const tx: any = { audit_logs: { create: jest.fn().mockResolvedValue({}) } };

    await logSubscriptionPlanDeletion(tx, 't-1', 'user-1', 'plan-9', 'Gold');

    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't-1',
        resource_id: 'plan-9',
      }),
    });
  });

  it('propagates an audit write failure instead of swallowing it', async () => {
    const tx: any = {
      audit_logs: { create: jest.fn().mockRejectedValue(new Error('db down')) },
    };

    await expect(
      logSubscriptionPlanDeletion(tx, 't-1', 'user-1', 'plan-9', 'Gold'),
    ).rejects.toThrow('db down');
  });
});
