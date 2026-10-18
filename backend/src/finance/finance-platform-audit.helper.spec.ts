import { Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { logSubscriptionPlanDeletion } from './finance-platform-audit.helper';

describe('logSubscriptionPlanDeletion', () => {
  afterEach(() => jest.restoreAllMocks());

  it('logs plan id and actor when no tenant exists, and writes no audit row', () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const log = jest.fn();
    const audit = Object.assign(Object.create(AuditService.prototype), { log });

    logSubscriptionPlanDeletion(audit, undefined, 'user-1', 'plan-9', 'Gold');

    expect(log).not.toHaveBeenCalled();
    const message = String(warn.mock.calls[0][0]);
    expect(message).toContain('plan-9');
    expect(message).toContain('user-1');
  });

  it('writes a tenant audit row when a tenant exists', () => {
    const log = jest.fn();
    const audit = Object.assign(Object.create(AuditService.prototype), { log });

    logSubscriptionPlanDeletion(audit, 't-1', 'user-1', 'plan-9', 'Gold');

    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't-1', resourceId: 'plan-9' }),
    );
  });
});
