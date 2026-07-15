import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SKIP_SUBSCRIPTION_KEY } from '../decorators/skip-subscription.decorator';
import { IS_PUBLIC_KEY } from '../../auth/public.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { CacheService } from '../../cache/cache.service';
import { resolveAuthenticatedTenantId } from './subscription-tenant-resolver';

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
 * - `past_due` → allow (dunning is handled by SubscriptionService cron)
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

  /** Subscription statuses that grant access. */
  private static readonly ALLOWED_STATUSES = new Set([
    'active',
    'trial',
    'trialing',
    'past_due',
  ]);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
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

    this.logger.warn(
      `Subscription denied for tenant ${tenantId}: status="${status}"`,
    );

    throw new HttpException(
      {
        statusCode: HttpStatus.PAYMENT_REQUIRED,
        error: 'Payment Required',
        message:
          'Your subscription is not active. Please update your billing to continue.',
      },
      HttpStatus.PAYMENT_REQUIRED,
    );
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
    const authHeader = request.headers?.['authorization'];
    return resolveAuthenticatedTenantId(
      this.prisma,
      typeof authHeader === 'string' ? authHeader : undefined,
    );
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

    // Try cache first
    const cached = await this.getCached(cacheKey);
    if (cached)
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
