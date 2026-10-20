import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ThrottlerGuard,
  ThrottlerModuleOptions,
  ThrottlerStorage,
  InjectThrottlerOptions,
  InjectThrottlerStorage,
} from '@nestjs/throttler';
import { hasValidatedBffPrincipal } from '../../auth/bff-request-intake.guard';
import { resolveAuthenticatedUserId } from './subscription-tenant-resolver';

const HEALTH_PATHS = new Set(['/health', '/api/health', '/api/v1/health']);

/**
 * Finding [4]: the stock ThrottlerGuard.getTracker keys on `req.ip`. Many
 * devices behind ONE shared-NAT school router present the same public IP, so
 * they share a single per-IP rate-limit budget and starve each other on
 * high-frequency sync writes. This guard instead meters per authenticated
 * principal:
 *
 * 1. INV-SEC-027: a portal cookie principal that the global BFF intake
 *    validated for THIS request (the private request/principal bridge, never a
 *    caller-influenced `req.user` or an unvalidated cookie value, which would
 *    let a forged cookie mint a fresh budget per request);
 * 2. otherwise the verified JWT `sub` of a valid Authorization bearer.
 *
 * Both are the same user id, so one principal has one budget across portal
 * and native clients. Every absent/invalid credential falls back to `req.ip`,
 * preserving public endpoint IP throttles (e.g. the anonymous /contact form
 * and the BFF login ceremony). Query strings are never authentication sources.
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

  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    if (hasValidatedBffPrincipal(req)) {
      const sub = (req.user as { sub?: unknown }).sub;
      if (typeof sub === 'string' && sub.length > 0) return sub;
    }
    const userId = await resolveAuthenticatedUserId(req);
    return userId ?? (req.ip as string);
  }
}
