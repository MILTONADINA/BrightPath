import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ThrottlerGuard,
  ThrottlerModuleOptions,
  ThrottlerStorage,
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  type ThrottlerLimitDetail,
  type ThrottlerRequest,
} from '@nestjs/throttler';
import { createHash } from 'node:crypto';
import { principalAggregateBudget } from './throttler-tiers.helper';
import { hasValidatedBffPrincipal } from '../../auth/bff-request-intake.guard';
import { resolveAuthenticatedUserId } from './subscription-tenant-resolver';
import {
  markPrincipalBudgetRefusal,
  PrincipalBudgetException,
} from '../security-signals/principal-budget-signal.helper';

/** Requests whose tracker is a verified principal (not an address), by tracker. */
const PRINCIPAL_TRACKERS = new WeakMap<object, string>();
/** Throttler tier whose verdict also charges the principal-wide bucket. */
const AGGREGATE_AT_TIER = 'long';
const AGGREGATE_THROTTLER = 'principal-aggregate';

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

  /**
   * INV-SEC-124: after the per-route verdict, a VERIFIED principal also
   * spends one principal-wide bucket shared by every route it can reach.
   * Anonymous (address-tracked) requests and routes that skip the tier (the
   * login route skips them all, INV-SEC-080) never reach this charge.
   */
  protected override async handleRequest(
    props: ThrottlerRequest,
  ): Promise<boolean> {
    const allowed = await super.handleRequest(props);
    if (!allowed || props.throttler.name !== AGGREGATE_AT_TIER) return allowed;
    const { req } = this.getRequestResponse(props.context);
    const principal = PRINCIPAL_TRACKERS.get(req as object);
    if (principal === undefined) return allowed;
    const budget = principalAggregateBudget(process.env);
    const key = createHash('sha256')
      .update(`${AGGREGATE_THROTTLER}-${principal}`)
      .digest('hex');
    const record = await this.storageService.increment(
      key,
      budget.ttl,
      budget.limit,
      budget.ttl,
      AGGREGATE_THROTTLER,
    );
    if (record.isBlocked) {
      const { res } = this.getRequestResponse(props.context);
      this.setResponseHeader(
        res,
        'Retry-After',
        Math.max(1, Math.ceil(record.timeToBlockExpire)),
      );
      // SEC-073: same 429 envelope, plus a marker so the exception filter
      // records one security event (the principal never rides the exception).
      markPrincipalBudgetRefusal(req as object, principal);
      throw new PrincipalBudgetException(
        await this.getErrorMessage(props.context, {
          limit: budget.limit,
          ttl: budget.ttl,
          key,
          tracker: principal,
          totalHits: record.totalHits,
          timeToExpire: record.timeToExpire,
          isBlocked: true,
          timeToBlockExpire: record.timeToBlockExpire,
        }),
      );
    }
    return true;
  }

  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    const cookieSubject = validatedBffSubject(req);
    if (cookieSubject) {
      PRINCIPAL_TRACKERS.set(req, cookieSubject);
      return cookieSubject;
    }
    const userId = await resolveAuthenticatedUserId(req);
    if (userId) PRINCIPAL_TRACKERS.set(req, userId);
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
