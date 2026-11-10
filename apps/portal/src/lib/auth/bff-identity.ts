/**
 * Identity for portal code that used to ask Supabase Auth directly. Under the
 * BFF (ADR-005) the browser has no provider session, so the identity is the
 * principal the BFF adopted; the legacy path keeps the Supabase lookup.
 */
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/auth/supabase-client';
import {
  getBffPrincipal,
  isBffWebSessionEnabled,
  type BffPrincipal,
} from '@/lib/auth/bff-web-session';

export function bffUserFromPrincipal(principal: BffPrincipal): User {
  return {
    id: principal.userId,
    aud: 'authenticated',
    app_metadata: {},
    user_metadata: {},
    created_at: '',
  };
}

/** Current user, or null when none is established. Throws on a legacy auth error. */
export async function getAuthenticatedUser(): Promise<User | null> {
  if (isBffWebSessionEnabled()) {
    const adopted = getBffPrincipal();
    return adopted ? bffUserFromPrincipal(adopted) : null;
  }
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error) throw error;
  return user;
}
