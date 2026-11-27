import type { Session, User } from '@supabase/supabase-js';
import type { BffPrincipalSummary } from './bff-session-client';

/**
 * Adapts a BFF principal to the Session shape the portal auth context already
 * renders from. It carries NO credential: both tokens are empty, so no code
 * path can send it as a Bearer value, and the cookie stays HttpOnly.
 */
export function bffPortalSession(principal: BffPrincipalSummary): Session {
  const user: User = {
    id: principal.userId,
    aud: 'authenticated',
    app_metadata: {},
    user_metadata: {},
    created_at: '',
  };
  return {
    access_token: '',
    refresh_token: '',
    expires_in: 0,
    token_type: 'bearer',
    user,
  };
}
