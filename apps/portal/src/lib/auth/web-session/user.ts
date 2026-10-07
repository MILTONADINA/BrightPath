import type { User } from '@supabase/supabase-js';
import type { WebSessionPrincipal } from './contract';

/**
 * The portal's user identity in web-session mode: only the allowlisted,
 * server-confirmed principal, shaped as a Supabase `User` for existing
 * consumers. It carries no token, claim or provider metadata. The email
 * confirmation instant is the backend's read of the provider's own account
 * row, so route guards evaluate a real value, never a missing one.
 */
export function webSessionUser(principal: WebSessionPrincipal): User {
  return {
    id: principal.userId,
    email: principal.email ?? undefined,
    email_confirmed_at: principal.emailConfirmedAt ?? undefined,
    aud: 'authenticated',
    app_metadata: {},
    user_metadata: {},
    created_at: '',
  } as User;
}
