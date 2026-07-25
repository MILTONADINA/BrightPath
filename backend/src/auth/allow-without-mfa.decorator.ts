import { SetMetadata } from '@nestjs/common';

/**
 * Exempt a route from MfaPolicyGuard.
 *
 * Only for routes a user MUST be able to reach in order to satisfy the policy
 * (MFA status/enable/verify) or to understand why they are blocked (own profile
 * read, sign-out). Everything else stays gated — an over-broad exemption here
 * silently turns `require_mfa` back into decoration.
 *
 * This is NOT @Public(): authentication is still required.
 *
 * @example
 * @AllowWithoutMfa()
 * @Post('mfa/:userId/verify')
 */
export const ALLOW_WITHOUT_MFA_KEY = 'allowWithoutMfa';
export const AllowWithoutMfa = () => SetMetadata(ALLOW_WITHOUT_MFA_KEY, true);
