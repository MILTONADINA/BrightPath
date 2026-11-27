import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PostgresThrottlerStorage } from '../cache/postgres-throttler.storage';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LMS_OFFLINE_RATE_LIMITS,
  type LmsOfflineRateBucket,
} from '../common/graph-lms-offline-experience-policy-helper';
import { lmsOfflineActor } from './lms-offline-actor';

export const LMS_OFFLINE_RATE_BUCKET_KEY = 'lmsOfflineRateBucket';

/** Names the FR-012 bucket a route draws from. */
export const LmsOfflineRateLimit = (bucket: LmsOfflineRateBucket) =>
  SetMetadata(LMS_OFFLINE_RATE_BUCKET_KEY, bucket);

const DEVICE_ID = /^[A-Za-z0-9._:-]{1,128}$/;

interface RateRequest {
  user?: { sub?: string; tenant_id?: string };
  body?: { device_id?: unknown };
  query?: { device_id?: unknown };
}

interface RateResponse {
  header(name: string, value: string): unknown;
}

/**
 * FR-012: per verified principal AND per registered device counters on the
 * shared PostgresThrottlerStorage (counters shared across instances; a
 * counter-store fault fails closed as 503). Exhaustion answers 429 with
 * Retry-After and a neutral body. The device id is only a counter key here;
 * the service validates it against the lease or authorization.
 */
@Injectable()
export class LmsOfflineRateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly storage: PostgresThrottlerStorage,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const bucket = this.reflector.getAllAndOverride<
      LmsOfflineRateBucket | undefined
    >(LMS_OFFLINE_RATE_BUCKET_KEY, [context.getHandler(), context.getClass()]);
    if (!bucket) return true;
    const http = context.switchToHttp();
    const req = http.getRequest<RateRequest>();
    const actor = lmsOfflineActor(req);
    const { limit, ttlMs } = LMS_OFFLINE_RATE_LIMITS[bucket];
    const keys = [`principal:${actor.tenantId}:${actor.actorId}`];
    const device = req.body?.device_id ?? req.query?.device_id;
    if (typeof device === 'string' && DEVICE_ID.test(device)) {
      keys.push(`device:${actor.tenantId}:${device}`);
    }
    for (const key of keys) {
      const record = await this.storage.increment(
        `lms-offline:${bucket}:${key}`,
        ttlMs,
        limit,
        0,
        'lms-offline',
      );
      if (record.totalHits > limit || record.isBlocked) {
        const retryAfter = Math.max(
          1,
          record.timeToBlockExpire || record.timeToExpire,
        );
        http
          .getResponse<RateResponse>()
          .header('Retry-After', String(retryAfter));
        throw new HttpException(
          {
            code: ErrorCode.LMS_OFFLINE_RATE_LIMITED,
            message: 'Too many requests. Please try again later.',
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
    return true;
  }
}
