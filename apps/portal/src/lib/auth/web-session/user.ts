import type { User } from '@supabase/supabase-js';
import type { WebSessionPrincipal } from './contract';

/**
 * The portal's user identity in web-session mode: only the allowlisted,
 * server-confirmed principal, shaped as a Supabase `User` for existing
 * consumers. It carries no token, claim or provider metadata.
 */
export function webSessionUser(principal: WebSessionPrincipal): User {
  return {
    id: principal.userId,
    email: principal.email ?? undefined,
    aud: 'authenticated',
    app_metadata: {},
    user_metadata: {},
    created_at: '',
  } as User;
}
