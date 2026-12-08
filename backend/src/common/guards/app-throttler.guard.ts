import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ThrottlerGuard,
  ThrottlerModuleOptions,
  ThrottlerStorage,
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  type ThrottlerLimitDetail,
} from '@nestjs/throttler';
import { hasValidatedBffPrincipal } from '../../auth/bff-request-intake.guard';
import { resolveAuthenticatedUserId } from './subscription-tenant-resolver';

const HEALTH_PATHS = new Set(['/health', '/api/health', '/api/v1/health']);

/**
 * Finding [4]: the stock ThrottlerGuard.getTracker keys on `req.ip`. Many
 * devices behind ONE shared-NAT school router present the same public IP, so
 * they share a single per-IP rate-limit budget and starve each other on
 * high-frequency sync writes. This guard instead meters per authenticated user
 * (the verified JWT `sub`) whenever a valid Authorization bearer is present.
 * Every absent/invalid header falls back to `req.ip`, preserving public
 * endpoint IP throttles (e.g. the anonymous /contact form). Query strings are
 * never authentication sources.
 */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storageService: ThrottlerStorage,
    reflector: Reflector,
  ) {
    super(options, storageService, reflector);
  }

  override canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      method?: string;
      path?: string;
      url?: string;
    }>();
    const path = request.path ?? request.url?.split('?')[0];
    if (request.method === 'GET' && path && HEALTH_PATHS.has(path)) {
      return Promise.resolve(true);
    }
    return super.canActivate(context);
  }

  protected override async throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    // SEC-029: named-tier headers are retained; standard clients need the
    // unsuffixed delay from this verdict's remaining block, in seconds.
    const { res } = this.getRequestResponse(context);
    this.setResponseHeader(
      res,
      'Retry-After',
      Math.ceil(detail.timeToBlockExpire),
    );
    return super.throwThrottlingException(context, detail);
  }

  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    const cookieSubject = validatedBffSubject(req);
    if (cookieSubject) return cookieSubject;
    const userId = await resolveAuthenticatedUserId(req);
    // Anonymous: the stock tracker normalizes the address (IPv4-mapped IPv6
    // to IPv4, IPv6 to its /64), so rotating host bits cannot evade a bound.
    return userId ?? super.getTracker(req);
  }
}

/**
 * G3.5 / SECURITY_SPEC 1.2: a portal (BFF cookie) request carries no Bearer,
 * so without this it would be metered per `req.ip` and every staff member
 * behind one school NAT would share one budget. Only the principal that
 * BffIntakeGate validated on THIS request counts (a `user` set any other way
 * is ignored). The provider subject is metered, matching the Bearer path's
 * JWT `sub`; an impersonation session is metered on its real actor.
 */
function validatedBffSubject(req: Record<string, unknown>): string | null {
  if (!hasValidatedBffPrincipal(req)) return null;
  const user = req.user as { sub?: unknown; actorSub?: unknown } | undefined;
  const subject = user?.actorSub ?? user?.sub;
  return typeof subject === 'string' && subject.length > 0 ? subject : null;
}
