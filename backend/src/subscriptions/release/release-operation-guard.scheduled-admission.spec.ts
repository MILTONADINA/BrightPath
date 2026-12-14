/** SEC-109 / INV-AUTHZ-156: the subscriptions release guard admits a scheduled run only on private attestation. */
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { CronSecretGuard } from '../../common/guards/cron-secret.guard';
import { admitScheduledIngress } from '../../release-authority/scheduled-control-plane-admission.helper';
import { scheduledBoot } from '../../release-authority/testing/scheduled-admission.spec-helper';
import { SubscriptionCronController } from '../subscription-cron.controller';
import { ReleaseOperationGuard } from './release-operation.guard';

const lifecycle = (request: object) =>
  new ExecutionContextHost(
    [request],
    SubscriptionCronController,
    SubscriptionCronController.prototype.run,
  );

it('admits the subscription lifecycle run only after signed ingress and the cron credential', () => {
  const saved = { ...process.env };
  process.env.NODE_ENV = 'production';
  process.env.CRON_SECRET = 'test-token-1';
  const request = { headers: { authorization: 'Bearer test-token-1' } };
  const context = lifecycle(request);
  const guard = new ReleaseOperationGuard(new Reflector());
  const disabled = expect.objectContaining({
    code: 'RELEASE.OPERATION.DISABLED',
  });
  try {
    // The scheduled handler carries no subscriptions catalogue binding: unattested, it is refused.
    expect(() => guard.canActivate(context)).toThrow(disabled);
    expect(admitScheduledIngress(scheduledBoot(), context)).toBe(true);
    // Signed ingress alone is not enough; the credential check must also have attested this request.
    expect(() => guard.canActivate(context)).toThrow(disabled);
    expect(new CronSecretGuard().canActivate(context)).toBe(true);
    expect(guard.canActivate(context)).toBe(true);
    // Attestation is per request object: an identical-looking request is still refused.
    expect(() => guard.canActivate(lifecycle({ ...request }))).toThrow(
      disabled,
    );
  } finally {
    process.env = saved;
  }
});
