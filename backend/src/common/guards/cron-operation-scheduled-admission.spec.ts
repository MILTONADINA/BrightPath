/** SEC-109 / INV-AUTHZ-156: owning-module proof of private scheduled admission. */
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { PaymentCleanupCronController } from '../../finance/payment-cleanup-cron.controller';
import { admitScheduledIngress } from '../../release-authority/scheduled-control-plane-admission.helper';
import { scheduledBoot } from '../../release-authority/testing/scheduled-admission.spec-helper';
import { CronOperationAdmissionGuard } from './cron-operation-admission.guard';
import { CronSecretGuard } from './cron-secret.guard';

it('admits a scheduled operation outside the baseline only after real ingress and credential checks', () => {
  const saved = { ...process.env };
  process.env.NODE_ENV = 'production';
  process.env.CRON_SECRET = 'test-token-1';
  const request = { headers: { authorization: 'Bearer test-token-1' } };
  const context = new ExecutionContextHost(
    [request],
    PaymentCleanupCronController,
    PaymentCleanupCronController.prototype.run,
  );
  const guard = new CronOperationAdmissionGuard(new Reflector());
  try {
    expect(() => guard.canActivate(context)).toThrow(
      expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
    );
    expect(admitScheduledIngress(scheduledBoot(), context)).toBe(true);
    expect(() => guard.canActivate(context)).toThrow(
      expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
    );
    expect(new CronSecretGuard().canActivate(context)).toBe(true);
    expect(guard.canActivate(context)).toBe(true);

    const otherRequest = new ExecutionContextHost(
      [{ ...request }],
      PaymentCleanupCronController,
      PaymentCleanupCronController.prototype.run,
    );
    expect(() => guard.canActivate(otherRequest)).toThrow(
      expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
    );
  } finally {
    process.env = saved;
  }
});
