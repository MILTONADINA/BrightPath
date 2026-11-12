/**
 * The signed-in user's id, read from the BFF web-session principal (FR-011,
 * ADR-005). The browser holds no provider session to read.
 *
 * Returns null — never a guess — when there is no live portal session, so
 * callers must fail closed rather than requesting a URL with `undefined`.
 */
import { currentWebSessionPrincipal, webSessionStatus } from '@/lib/api/auth/web-session';

export async function getAuthenticatedUserId(): Promise<string | null> {
  try {
    const principal = currentWebSessionPrincipal() ?? (await webSessionStatus());
    return principal?.userId ?? null;
  } catch {
    return null;
  }
}
