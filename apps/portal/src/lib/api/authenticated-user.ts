/**
 * The signed-in user's id, read from the BFF web-session principal (FR-011,
 * ADR-005). The browser holds no provider session to read.
 *
 * Returns null — never a guess — when there is no live portal session, so
 * callers must fail closed rather than requesting a URL with `undefined`.
 */
import {
  currentWebSessionPrincipal,
  webSessionStatus,
  WebSessionError,
} from '@/lib/api/auth/web-session';

export async function getAuthenticatedUserId(): Promise<string | null> {
  try {
    const principal = currentWebSessionPrincipal() ?? (await webSessionStatus());
    return principal?.userId ?? null;
  } catch (error) {
    // A missing session is signed-out. An outage is not proof of that.
    if (error instanceof WebSessionError && error.failure === 'denied') return null;
    throw error;
  }
}
