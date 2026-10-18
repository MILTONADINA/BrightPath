import { Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ThrottlerGuard,
  ThrottlerModuleOptions,
  ThrottlerStorage,
  InjectThrottlerOptions,
  InjectThrottlerStorage,
} from '@nestjs/throttler';
import { resolveAuthenticatedUserId } from './subscription-tenant-resolver';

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

  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    const headers = (req.headers ?? {}) as Record<string, unknown>;
    const authorization =
      typeof headers.authorization === 'string'
        ? headers.authorization
        : undefined;
    const userId = await resolveAuthenticatedUserId(authorization);
    return userId ?? (req.ip as string);
  }
}
