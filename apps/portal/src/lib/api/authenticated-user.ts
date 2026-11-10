/**
 * The signed-in user's id, read from the Supabase auth session.
 *
 * This is an AUTH operation, not a business-data read — the only thing the
 * Supabase client is allowed to do from a portal surface (CLAUDE.md rule 3).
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
import { getBffPrincipal, isBffWebSessionEnabled } from '@/lib/auth/bff-web-session';

export async function getAuthenticatedUserId(): Promise<string | null> {
  // ADR-005: under the BFF the adopted portal principal is the identity; the
  // browser holds no provider session to read.
  if (isBffWebSessionEnabled()) return getBffPrincipal()?.userId ?? null;
  const { data, error } = await supabase.auth.getSession();
  if (error) return null;
  return data.session?.user?.id ?? null;
}
