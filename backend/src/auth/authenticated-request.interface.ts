/**
 * Authenticated Request Interface
 *
 * Provides type-safe access to user and tenant context in controllers.
 * Use this instead of `any` for @Request() decorated parameters.
 */
import { AppRole } from './app-roles';

/**
 * JWT payload from Supabase auth
 */
export interface JwtPayload {
  /** User ID (sub claim) */
  sub: string;
  /** Email address */
  email?: string;
  /** Issued at timestamp */
  iat?: number;
  /** Expiration timestamp */
  exp?: number;
  /** Audience */
  aud?: string;
  /** Role from Supabase (if set) */
  role?: string;
  /** Supabase-signed authentication methods and their provider timestamps. */
  amr?: unknown[];
}

/**
 * User object attached to request by SupabaseGuard
 */
export interface AuthUser extends JwtPayload {
  /** Alias for sub (user ID) */
  userId?: string;
  /** Tenant ID from public_users table */
  tenant_id?: string;

  /** Supabase `session_id` claim — identifies this device session. */
  sessionId?: string | null;

  /** Original authenticated support actor when `sub` is impersonated. */
  actorSub?: string;

  /** Active server-stored impersonation session backing the effective identity. */
  impersonationSessionId?: string;
}

/**
 * Authenticated request with user and tenant context
 *
 * @example
 * ```typescript
 * @Get('students')
 * getStudents(@Request() req: AuthenticatedRequest) {
 *   const userId = req.user.sub;
 *   const tenantId = req.tenantId;
 *   return this.studentsService.findAll({ userId, tenantId });
 * }
 * ```
 */
export interface AuthenticatedRequest {
  /** Authenticated user from JWT */
  user: AuthUser;

  /** Tenant ID (attached by RolesGuard) */
  tenantId?: string;

  /** User's normalized roles (attached by RolesGuard) */
  userRoles?: AppRole[];

  /** Roles that matched the current route's @Roles policy. */
  authorizedRoles?: AppRole[];

  /** Request headers */
  headers?: Record<string, string | string[] | undefined>;

  /** Query parameters */
  query?: Record<string, string | string[] | undefined>;

  /** Request body */
  body?: unknown;

  /** Request params */
  params?: Record<string, string>;
}
