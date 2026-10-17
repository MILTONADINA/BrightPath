import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ThrottlerGuard,
  ThrottlerModuleOptions,
  ThrottlerStorage,
  InjectThrottlerOptions,
  InjectThrottlerStorage,
} from '@nestjs/throttler';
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

  protected getTracker(req: Record<string, unknown>): Promise<string> {
    const headers = (req.headers ?? {}) as Record<string, unknown>;
    const authorization =
      typeof headers.authorization === 'string'
        ? headers.authorization
        : undefined;
    const userId = resolveAuthenticatedUserId(authorization);
    return Promise.resolve(userId ?? (req.ip as string));
  }
}
