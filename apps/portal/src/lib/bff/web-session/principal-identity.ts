/**
 * FR-005: the signed-in identity for code that needs "who am I" (the user id
 * to address a `/:userId` route, or a not-signed-in check).
 *
 * - BFF mode: GET web-session status through the shared adapter. The result is
 *   a `User`-typed projection carrying the server-issued id only: no email, no
 *   metadata and no provider token. It is presentation/addressing input, never
 *   authority; NestJS authorizes every request.
 * All callers share the active cookie-session authority; no provider fallback.
 */
import type { User } from '@supabase/supabase-js';
import { webSessionStatus } from '@/lib/api/auth/web-session';
import type { BffWebPrincipal } from './contract';

export interface PortalAuthUserResult {
  readonly user: User | null;
  readonly error: Error | null;
}

/** A `User`-typed projection of the principal: id only, no provider data. */
export function principalAsUser(principal: BffWebPrincipal): User {
  return {
    id: principal.userId,
    aud: 'authenticated',
    app_metadata: {},
    user_metadata: {},
    created_at: '',
  };
}

export async function getPortalAuthUser(): Promise<PortalAuthUserResult> {
  try {
    const principal = await webSessionStatus();
    return { user: principal ? principalAsUser(principal) : null, error: null };
  } catch (error) {
    return { user: null, error: error instanceof Error ? error : new Error('BFF session status failed') };
  }
}

/** The signed-in user id, or null (never a guess) when there is none or the lookup failed. */
export async function getPortalAuthUserId(): Promise<string | null> {
  const { user, error } = await getPortalAuthUser();
  if (error) return null;
  return user?.id ?? null;
}
