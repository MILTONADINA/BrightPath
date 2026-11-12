/**
 * The signed-in user's id.
 *
 * FR-005: in BFF mode it comes from the same-origin web-session status (no
 * provider SDK, no provider token); only the dev/test supabase-direct
 * transitional path reads the Supabase auth session.
 * It exists so an API module can address a `/:userId` backend route for "my own
 * …" reads without every caller having to thread the id down from a React
 * context.
 *
 * Returns null — never a guess — when there is no session. supabase-js resolves
 * with `{ data, error }` and does not throw, so a transport failure surfaces as
 * a missing session and callers must fail closed on null rather than requesting
 * a URL with `undefined` in it.
 */
import { supabase } from '@/lib/auth/supabase-client';
import { getPortalAuthUserId } from '@/lib/bff/web-session/principal-identity';
import { isBffSessionMode } from '@/lib/bff/web-session/session-mode.config';

export async function getAuthenticatedUserId(): Promise<string | null> {
  if (isBffSessionMode()) return getPortalAuthUserId();
  const { data, error } = await supabase.auth.getSession();
  if (error) return null;
  return data.session?.user?.id ?? null;
}
