import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Logger,
  Inject,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SKIP_SUBSCRIPTION_KEY } from '../decorators/skip-subscription.decorator';
import { IS_PUBLIC_KEY } from '../../auth/public.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { CacheService } from '../../cache/cache.service';
import { isAdmittedByStanding } from '../../school-standing/school-standing.decorator';
import { requireStandingWrite } from '../../school-standing/school-standing-admission.helper';
import {
  SCHOOL_STANDING,
  type SchoolStanding,
} from '../../school-standing/school-standing.service';
import { resolveAuthenticatedTenantId } from './subscription-tenant-resolver';
import { ErrorCode } from '../errors/error-codes';

/**
 * Cached subscription status stored in the in-process cache or in-memory.
 */
interface CachedSubscriptionStatus {
  status: string;
  currentPeriodEnd: string | null;
  fetchedAt: number;
}

/**
 * SubscriptionGuard — enforces that the tenant has an active (or trialing) subscription.
 *
 * Registered as a GLOBAL APP_GUARD, so it runs BEFORE the controller-scoped
 * SupabaseGuard/RolesGuard. At guard time `request.user` and `request.tenantId`
 * are therefore still undefined, so the paywall tenant is resolved by VERIFYING
 * the bearer JWT in-guard and reading the tenant from the principal's profile
 * (R15-03). The tenant is NEVER taken from a client-controlled source
 * (X-Tenant-ID header / ?tenant_id / body) — that would let an expired tenant
 * defeat the 402 by presenting another tenant's id.
 *
 * Behaviour:
 * - `active` / `trial` → allow
 * - `past_due` → allow only while a verified paid-period end is within grace
 * - `expired` / `cancelled` / `suspended` / missing → 402 Payment Required
 * - `@Public()` or `@SkipSubscription()` routes are always allowed
 *
 * Caching:
 * - In-process CacheService (60 s TTL); falls back to in-memory Map.
 */
@Injectable()
export class SubscriptionGuard implements CanActivate {
  private readonly logger = new Logger(SubscriptionGuard.name);

  /** In-memory fallback cache when the shared cache is unavailable. */
  private readonly memoryCache = new Map<string, CachedSubscriptionStatus>();

  /** Cache TTL in seconds. */
  private static readonly CACHE_TTL_SECONDS = 60;

  /** Subscription statuses that grant access unconditionally. */
  private static readonly ALLOWED_STATUSES = new Set([
    'active',
    'trial',
    'trialing',
  ]);

  /**
   * Hard, platform-fixed grace window (days) for a `past_due` tenant. This is
   * the REAL paywall backstop and is intentionally NOT the tenant-configurable
   * dunning `autoSuspendDays`: a tenant admin can set that to 365 or disable
   * dunning entirely (enabled=false), which stops the lifecycle cron from ever
   * flipping past_due→suspended — granting permanent free paid access. The guard
   * is the enforcement point, so it must not trust tenant-controlled billing
   * config; beyond this fixed window a past_due tenant is denied regardless.
   */
  private static readonly MAX_PAST_DUE_GRACE_DAYS = 14;

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    @Optional()
    @Inject(SCHOOL_STANDING)
    private readonly standing?: SchoolStanding,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // 1. Skip for @Public() endpoints (no auth required at all)
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    // 2. Skip for @SkipSubscription() endpoints
    const skipSubscription = this.reflector.getAllAndOverride<boolean>(
      SKIP_SUBSCRIPTION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (skipSubscription) return true;

    // 3. Resolve tenant ID strictly from the AUTHENTICATED principal.
    const request = context.switchToHttp().getRequest<{
      tenantId?: string;
      user?: { sub?: string; tenant_id?: string };
      headers?: Record<string, string | string[] | undefined>;
    }>();

    // INV-AUTHZ-555: the trial standing guard already judged this request.
    if (isAdmittedByStanding(request)) return true;

    const tenantId = await this.resolveTenantId(request);

    // If no tenant ID is available, skip subscription check.
    // This covers super-admin / platform endpoints that aren't tenant-scoped.
    if (!tenantId) return true;

    // 4. Check subscription status (cached)
    const { status, currentPeriodEnd } =
      await this.getSubscriptionSnapshot(tenantId);

    if (SubscriptionGuard.ALLOWED_STATUSES.has(status)) {
      return true;
    }

    // past_due → allow ONLY within the platform-fixed hard grace window. A
    // tenant who is past_due keeps access for MAX_PAST_DUE_GRACE_DAYS after the
    // period ended, then is denied — even though the tenant-controlled dunning
    // cron may (by design or abuse) never mark them suspended. This makes the
    // guard, not the tenant's own dunning config, the true paywall.
    if (status === 'past_due') {
      // Missing paid-period evidence can never prove that a delinquent tenant
      // is inside grace. Otherwise pending -> past_due rows with no dates gain
      // paid access indefinitely.
      if (!currentPeriodEnd) {
        this.logger.warn(
          `Subscription past_due without current_period_end for tenant ${tenantId} — denying`,
        );
      } else {
        const daysPastDue =
          (Date.now() - new Date(currentPeriodEnd).getTime()) / 86_400_000;
        if (daysPastDue <= SubscriptionGuard.MAX_PAST_DUE_GRACE_DAYS) {
          return true;
        }
        this.logger.warn(
          `Subscription past_due ${daysPastDue.toFixed(1)}d (> ${SubscriptionGuard.MAX_PAST_DUE_GRACE_DAYS}d grace) for tenant ${tenantId} — denying`,
        );
      }
      // fall through to the 402 below.
    }

    // Graceful cancellation: a subscription cancelled with cancel_at_period_end
    // keeps access until the paid period ends (the lifecycle cron expires it
    // then). Without this, setting status='cancelled' on cancel would lock the
    // tenant out immediately despite having paid through the period.
    if (
      status === 'cancelled' &&
      currentPeriodEnd &&
      new Date(currentPeriodEnd) > new Date()
    ) {
      return true;
    }

    // Ledger BM-262: no paid row at all, so the provisioned school's trial
    // decides. A paid row keeps the rules above.
    if (
      status === 'none' &&
      (await this.admitByTrial(context, request, tenantId))
    ) {
      return true;
    }

    this.logger.warn(
      `Subscription denied for tenant ${tenantId}: status="${status}"`,
    );

    throw new HttpException(
      {
        statusCode: HttpStatus.PAYMENT_REQUIRED,
        error: 'Payment Required',
        // Stable machine code: the global HttpExceptionFilter forwards a string
        // `code` from the response body into the { error: { code } } envelope.
        code: ErrorCode.SUBSCRIPTION_INACTIVE,
        message:
          'Your subscription is not active. Please update your billing to continue.',
      },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }

  /** False = no readable trial (402 follows). An ended trial is read-only. */
  private async admitByTrial(
    context: ExecutionContext,
    request: object,
    tenantId: string,
  ): Promise<boolean> {
    if (!this.standing) return false;
    const access = await this.standing.provisionedSnapshot(request, tenantId);
    if (!access?.mayRead) return false;
    requireStandingWrite(
      this.reflector,
      context,
      access,
      this.standing.clock.now(),
    );
    return true;
  }

  /**
   * Resolve tenant ID from the AUTHENTICATED principal ONLY.
   *
   * Priority:
   *   1. `request.tenantId` (RolesGuard-attached) — JWT-derived, set only if an
   *      upstream auth guard already ran for this request.
   *   2. `request.user.tenant_id` — populated by SupabaseGuard from the verified
   *      JWT, again only if auth already ran.
   *   3. Verify the bearer JWT here and read the tenant from the principal's
   *      profile — the path that actually executes for the global guard, since
   *      (1) and (2) are still undefined before the controller guards run.
   *
   * The X-Tenant-ID header / query / body are NEVER consulted: those are
   * client-controlled and would let an expired tenant spoof an active one to
   * bypass the 402 paywall (R15-03).
   */
  private async resolveTenantId(request: {
    tenantId?: string;
    user?: { sub?: string; tenant_id?: string };
    headers?: Record<string, string | string[] | undefined>;
  }): Promise<string | undefined> {
    // Already resolved by an upstream auth guard (JWT-derived).
    if (request.tenantId) return request.tenantId;
    if (request.user?.tenant_id) return request.user.tenant_id;

    // Global-guard path: verify the bearer JWT and resolve the tenant from the
    // principal's profile. Never trusts a client-supplied tenant.
    return resolveAuthenticatedTenantId(this.prisma, request);
  }

  /**
   * Get subscription status with caching.
   * Returns the status string ('active', 'trial', 'expired', etc.)
   * or 'none' if no subscription exists.
   */
  private async getSubscriptionSnapshot(
    tenantId: string,
  ): Promise<{ status: string; currentPeriodEnd: string | null }> {
    const cacheKey = `sub:status:${tenantId}`;

    // A cached status that can GRANT access is never authoritative. Billing
    // writes are durable before cache invalidation and this guard can run in a
    // different process, so reusing a positive snapshot creates a revocation
    // window in which a suspended tenant keeps paid access. Negative snapshots
    // may be reused because they cannot expand authority.
    const cached = await this.getCached(cacheKey);
    if (
      cached &&
      !SubscriptionGuard.ALLOWED_STATUSES.has(cached.status) &&
      cached.status !== 'past_due' &&
      cached.status !== 'cancelled'
    )
      return {
        status: cached.status,
        currentPeriodEnd: cached.currentPeriodEnd,
      };

    // Query database
    const subscription = await this.prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
      select: {
        status: true,
        current_period_end: true,
      },
    });

    const status = subscription?.status ?? 'none';
    const periodEnd = subscription?.current_period_end?.toISOString() ?? null;

    // Cache result
    const entry: CachedSubscriptionStatus = {
      status,
      currentPeriodEnd: periodEnd,
      fetchedAt: Date.now(),
    };
    await this.setCached(cacheKey, entry);

    return { status, currentPeriodEnd: periodEnd };
  }

  // ==================== Caching Helpers ====================

  private async getCached(
    key: string,
  ): Promise<CachedSubscriptionStatus | null> {
    // Try the shared in-process cache first
    if (this.cache.isAvailable()) {
      try {
        const value = await this.cache.get<CachedSubscriptionStatus>(key);
        if (value) return value;
      } catch {
        // Fall through to memory cache
      }
    }

    // In-memory fallback
    const entry = this.memoryCache.get(key);
    if (entry) {
      const ageMs = Date.now() - entry.fetchedAt;
      if (ageMs < SubscriptionGuard.CACHE_TTL_SECONDS * 1000) {
        return entry;
      }
      this.memoryCache.delete(key);
    }

    return null;
  }

  private async setCached(
    key: string,
    value: CachedSubscriptionStatus,
  ): Promise<void> {
    // Shared in-process cache
    if (this.cache.isAvailable()) {
      try {
        await this.cache.set(key, value, SubscriptionGuard.CACHE_TTL_SECONDS);
        return;
      } catch {
        // Fall through to memory cache
      }
    }

    // In-memory fallback
    this.memoryCache.set(key, value);

    // Basic eviction: cap at 10 000 entries
    if (this.memoryCache.size > 10_000) {
      const firstKey = this.memoryCache.keys().next().value;
      if (firstKey !== undefined) {
        this.memoryCache.delete(firstKey);
      }
    }
  }
}
