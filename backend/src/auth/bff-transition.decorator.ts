import { SetMetadata } from '@nestjs/common';

/**
 * Marks one explicit BFF session transition route (login, current, refresh,
 * logout, CSRF probe). Ordinary cookie intake must not authenticate these:
 * refresh cannot require an unexpired provider access token, and logout uses
 * the revocation-only historical locator. The route's service applies the
 * exact Origin/Fetch-Metadata/CSRF policy itself; this is never a cookie
 * exemption for @Public() or any other route.
 */
export const BFF_TRANSITION_KEY = 'bffTransition';
export const BffTransition = () => SetMetadata(BFF_TRANSITION_KEY, true);
