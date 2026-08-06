/**
 * Type declarations for Express Request with JWT user from Supabase Auth
 *
 * The user object is populated by the SupabaseStrategy after JWT validation.
 */
import { Request } from 'express';
import type { AppRole } from '../auth/app-roles';

// Augment Express namespace
declare global {
  namespace Express {
    /**
     * User object populated from Supabase JWT payload
     * @see backend/src/auth/supabase.strategy.ts
     */
    interface User {
      /** Supabase user ID (UUID) */
      sub: string;
      /** Alias for sub - user ID */
      userId: string;
      /** User's email address */
      email?: string;
      /** Supabase role (authenticated, anon) */
      role?: string;
      /** Custom app metadata from Supabase */
      appMetadata?: Record<string, unknown>;
      /** User profile metadata */
      userMetadata?: Record<string, unknown>;
      /** Tenant ID from public_users table */
      tenant_id?: string;
    }

    // Ensure Request has user property
    interface Request {
      user?: User;
      /**
       * Roles resolved + attached by RolesGuard (normalized AppRole strings).
       * Used by controllers for object-level (per-record) authorization beyond
       * the coarse @Roles gate. Typed as AppRole[] (a string union) so existing
       * `ROLE_ARRAY.includes(r)` checks stay sound; still assignable to any
       * string[] consumer.
       */
      userRoles?: AppRole[];
    }
  }
}

/**
 * Type for authenticated requests where user is guaranteed
 * Use this type in controllers that are protected by SupabaseGuard
 */
export interface AuthenticatedRequest extends Request {
  user: Express.User;
}

export {};
