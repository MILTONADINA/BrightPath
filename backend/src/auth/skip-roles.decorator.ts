import { SetMetadata } from '@nestjs/common';

/**
 * Decorator to skip role checks but STILL REQUIRE authentication.
 *
 * Use this for endpoints where:
 * - User must be logged in (JWT required)
 * - But user doesn't need any specific role yet (e.g., during onboarding)
 *
 * This is different from @Public() which skips authentication entirely.
 *
 * @example
 * @SkipRoles()
 * @Post('initialize')
 * async initializeOrganization(@CurrentUser() user: AuthenticatedUser) {
 *   // user.sub is guaranteed to exist here
 * }
 */
export const SKIP_ROLES_KEY = 'skipRoles';
export const SkipRoles = () => SetMetadata(SKIP_ROLES_KEY, true);
