import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import type { Request } from 'express';

/** Env var holding the shared secret the identity provider presents. */
export const AUTH_HOOK_SECRET_ENV = 'AUTH_HOOK_SECRET';

/** Constant-time compare so the check cannot leak per-byte match progress. */
function safeStringEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

/**
 * Guards the login-attempt ingest endpoint.
 *
 * Account lockout can only be driven by an ATTESTED signal. The backend never
 * sees a failed sign-in — authentication happens against Supabase Auth, and
 * POST /auth/session/login fires only AFTER a success, from an already
 * authenticated context. The tempting shortcut is to let the portal report its
 * own failures, but an unauthenticated "this user failed to log in" endpoint is
 * a lockout weapon: anyone could POST failures for a principal's account and
 * lock them out of the platform. So the report must come from the identity
 * provider, proving it with a shared secret the client never holds.
 *
 * Fail-closed: if the secret is unset the endpoint is refused rather than left
 * open, and ENFORCEMENT.lockout reports false so no compliance screen claims a
 * protection that is not switched on.
 */
@Injectable()
export class AuthHookSecretGuard implements CanActivate {
  private readonly logger = new Logger(AuthHookSecretGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const secret = process.env[AUTH_HOOK_SECRET_ENV];
    if (!secret) {
      this.logger.error(
        `${AUTH_HOOK_SECRET_ENV} is not configured; refusing auth-hook request.`,
      );
      throw new UnauthorizedException('Auth hook is not configured');
    }

    const authorization = req.headers['authorization'];
    if (
      typeof authorization !== 'string' ||
      !safeStringEqual(authorization, `Bearer ${secret}`)
    ) {
      this.logger.warn('Rejected unauthorized auth-hook request');
      throw new UnauthorizedException(
        'Invalid or missing auth-hook credentials',
      );
    }
    return true;
  }
}

/** True when the deployment has switched the attested ingest on. */
export function isAuthHookConfigured(): boolean {
  return Boolean(process.env[AUTH_HOOK_SECRET_ENV]);
}
