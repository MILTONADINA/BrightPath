import { Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  SkipThrottle,
  ThrottlerGuard,
  ThrottlerModuleOptions,
  ThrottlerStorage,
  InjectThrottlerOptions,
  InjectThrottlerStorage,
} from '@nestjs/throttler';
import { resolveAuthenticatedUserId } from './subscription-tenant-resolver';

// Health endpoints must never be throttled (monitoring probes hit these rapidly).
const HEALTH_PREFIXES = ['/health', '/api/health', '/api/v1/health'];
const isHealthPath = (path: string) => HEALTH_PREFIXES.some((p) => path.startsWith(p));

function sseQueryAuthorization(
  req: Record<string, unknown>,
): string | undefined {
  const rawPath =
    typeof req.path === 'string'
      ? req.path
      : typeof req.originalUrl === 'string'
        ? req.originalUrl.split('?')[0]
        : '';
  const path = rawPath.replace(/\/+$/, '');
  if (!path.endsWith('/events/stream')) return undefined;

  const query = (req.query ?? {}) as Record<string, unknown>;
  const token = query.token;
  return typeof token === 'string' && token.length > 0
    ? `Bearer ${token}`
    : undefined;
}

/**
 * Finding [4]: the stock ThrottlerGuard.getTracker keys on `req.ip`. Many
 * devices behind ONE shared-NAT school router present the same public IP, so
 * they share a single per-IP rate-limit budget and starve each other on
 * high-frequency sync writes. This guard instead meters per authenticated user
 * (the verified JWT `sub`) whenever a valid bearer token is present. The SSE
 * stream may supply that bearer in its query because EventSource cannot set a
 * header. Every absent/invalid token falls back to `req.ip`, preserving public
 * endpoint IP throttles (e.g. the anonymous /contact form).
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

  override shouldActivate(context: any): boolean {
    const request = context.switchToHttp().getRequest();
    const path = typeof request.path === 'string'
      ? request.path
      : typeof request.url === 'string' ? request.url.split('?')[0] : '';
    if (isHealthPath(path)) return false;
    return super.shouldActivate(context);
  }

  protected getTracker(req: Record<string, unknown>): Promise<string> {
    const headers = (req.headers ?? {}) as Record<string, unknown>;
    const authorization =
      typeof headers.authorization === 'string'
        ? headers.authorization
        : undefined;
    const userId =
      resolveAuthenticatedUserId(authorization) ??
      resolveAuthenticatedUserId(sseQueryAuthorization(req));
    return Promise.resolve(userId ?? (req.ip as string));
  }
}
