import { SetMetadata } from '@nestjs/common';

/**
 * Marks one explicit BFF session transition route (login, current, refresh,
 * logout, CSRF probe). Ordinary cookie intake must not authenticate these:
 * refresh cannot require an unexpired provider access token, and logout uses
 * the revocation-only historical locator. The route's service applies the
 * exact Origin/Fetch-Metadata/CSRF policy itself; this is never a cookie
 * exemption for @Public() or any other route.
 *
 * INV-SEC-030 reuses the marker for the single-use link ceremonies (recovery,
 * account setup, invitation acceptance). They authenticate by a link, never by a
 * cookie, so ordinary intake must not treat a presented cookie as their
 * authority; their services apply the same ceremony policy.
 */
export const BFF_TRANSITION_KEY = 'bffTransition';
export const BffTransition = () => SetMetadata(BFF_TRANSITION_KEY, true);
