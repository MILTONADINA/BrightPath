import { applyDecorators } from '@nestjs/common';
import { ApiExtension } from '@nestjs/swagger';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { AllowPasswordChange } from '../auth/allow-password-change.decorator';
import { AllowWithoutMfa } from '../auth/allow-without-mfa.decorator';

/**
 * Marks a read of the CALLER'S OWN identity record that the portal shell needs
 * before it can render any gate (forced password change, MFA enrolment, or a
 * billing prompt). Composes:
 * - @SkipSubscription(): a lapsed tenant (402 from SubscriptionGuard) must still
 *   be able to identify the caller; the response is the caller's own record
 *   and grants no tenant business data.
 * - @AllowPasswordChange() / @AllowWithoutMfa(): the same reachability the
 *   shell already required under a forced password change or MFA block.
 *
 * OpenAPI: `x-subscription-guard-exempt` states that the operation never returns
 * the 402 SUBSCRIPTION.INACTIVE denial documented on the API description.
 *
 * Never apply this to an endpoint that returns tenant business data.
 */
export const SelfIdentityRead = () =>
  applyDecorators(
    SkipSubscription(),
    AllowPasswordChange(),
    AllowWithoutMfa(),
    ApiExtension('x-subscription-guard-exempt', true),
  );
