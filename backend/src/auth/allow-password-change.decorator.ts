import { SetMetadata } from '@nestjs/common';

/**
 * Marks a route as reachable even while the caller is under a forced
 * password change (profiles.must_change_password = true).
 *
 * MustChangePasswordGuard 403s every other authenticated route for a flagged
 * user, so the small set of endpoints the user needs to actually clear the
 * flag — read their profile / password status, log out, and (critically)
 * acknowledge the password change — MUST carry this decorator, otherwise the
 * user is permanently locked out of the very action that unblocks them.
 */
export const ALLOW_PASSWORD_CHANGE_KEY = 'allowPasswordChange';
export const AllowPasswordChange = () =>
  SetMetadata(ALLOW_PASSWORD_CHANGE_KEY, true);
