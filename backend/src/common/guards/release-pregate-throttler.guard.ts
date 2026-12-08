import {
  Injectable,
  Logger,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import {
  InjectThrottlerStorage,
  ThrottlerException,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import type { Response } from 'express';
import { normalizeIp } from '@nestjs/throttler/dist/ip';
import {
  isReleaseRestrictedRuntime,
  releaseAuthorityUnavailable,
} from './release-admission.guard';
import { releasePreGateBudget } from './release-pregate-budget.helper';

const HEALTH_PATHS = new Set(['/health', '/api/health', '/api/v1/health']);

/**
 * Review LOW (INV-AUTHZ-043): a per-client-IP budget that runs BEFORE
 * ReleaseAdmissionGuard in a release-restricted runtime, so an anonymous
 * flood cannot drive the release-authority gate's database snapshot once a
 * boot policy is installed. It is metered on the same durable
 * PostgresThrottlerStorage as AppThrottlerGuard, under its own throttler
 * name, and does not replace or reorder the per-user AppThrottlerGuard
 * (BffIntakeGate -> CredentialChannelGuard -> AppThrottlerGuard). Health
 * probes are exempt; an unavailable budget store fails closed.
 */
@Injectable()
export class ReleasePreGateThrottlerGuard implements CanActivate {
  private readonly logger = new Logger(ReleasePreGateThrottlerGuard.name);
  private readonly budget = releasePreGateBudget();

  constructor(
    @InjectThrottlerStorage() private readonly storage: ThrottlerStorage,
  ) {
    if (this.budget.invalid.length > 0) {
      this.logger.warn(
        `release_pregate_config_invalid{keys=${this.budget.invalid.join(',')}} using documented defaults`,
      );
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (
      context.getType() !== 'http' ||
      !isReleaseRestrictedRuntime(process.env)
    )
      return true;
    const req = context.switchToHttp().getRequest<{
      method?: string;
      path?: string;
      url?: string;
      ip?: string;
    }>();
    const path = req.path ?? req.url?.split('?')[0];
    if (req.method === 'GET' && path && HEALTH_PATHS.has(path)) return true;
    let record;
    try {
      record = await this.storage.increment(
        `release-pregate:${req.ip ? normalizeIp(req.ip) : 'unknown'}`,
        this.budget.ttl_ms,
        this.budget.limit,
        this.budget.ttl_ms,
        'release-pregate',
      );
    } catch {
      throw releaseAuthorityUnavailable();
    }
    if (record.isBlocked || record.totalHits > this.budget.limit) {
      context
        .switchToHttp()
        .getResponse<Response>()
        .setHeader(
          'Retry-After',
          String(
            Math.ceil(
              record.isBlocked && record.timeToBlockExpire > 0
                ? record.timeToBlockExpire
                : record.timeToExpire,
            ),
          ),
        );
      throw new ThrottlerException();
    }
    return true;
  }
}
