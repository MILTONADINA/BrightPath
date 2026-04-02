import { SetMetadata } from '@nestjs/common';

/**
 * Decorator to skip subscription enforcement.
 *
 * Use this for endpoints that must be accessible regardless of subscription status:
 * - Auth endpoints (login, logout, password reset)
 * - Health checks
 * - Billing / subscription management endpoints
 * - Onboarding flows
 *
 * The user still needs to be authenticated (handled by SupabaseGuard).
 * This only exempts the endpoint from the subscription-active check.
 *
 * @example
 * @SkipSubscription()
 * @Post('subscribe')
 * async subscribe(@CurrentUser() user: AuthenticatedUser) { ... }
 */
export const SKIP_SUBSCRIPTION_KEY = 'skipSubscription';
export const SkipSubscription = () =>
  SetMetadata(SKIP_SUBSCRIPTION_KEY, true);
