import { Logger, type LoggerService } from '@nestjs/common';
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

  it('writes the whole deletion record: action, resource, name and success status', async () => {
    const tx: any = { audit_logs: { create: jest.fn().mockResolvedValue({}) } };

    await logSubscriptionPlanDeletion(tx, 't-1', 'user-1', 'plan-9', 'Gold');

    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: {
        tenant_id: 't-1',
        user_id: 'user-1',
        action: 'DELETE',
        resource_type: 'SubscriptionPlan',
        resource_id: 'plan-9',
        changes: { name: 'Gold' },
        status: 'success',
      },
    });
  });

  it('the platform-action warning is attributed to the FinancePlatformAudit logger context', async () => {
    const seen: unknown[][] = [];
    const sink: LoggerService = {
      log: () => undefined,
      error: () => undefined,
      debug: () => undefined,
      verbose: () => undefined,
      warn: (...args: unknown[]) => {
        seen.push(args);
      },
    };
    Logger.overrideLogger(sink);
    try {
      const tx: any = { audit_logs: { create: jest.fn() } };
      await logSubscriptionPlanDeletion(
        tx,
        undefined,
        'user-1',
        'plan-9',
        'Gold',
      );
    } finally {
      Logger.overrideLogger(false);
    }
    expect(seen).toHaveLength(1);
    expect(seen[0][seen[0].length - 1]).toBe('FinancePlatformAudit');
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
