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
 * Must run AFTER SupabaseGuard + RolesGuard so that `request.tenantId` or
 * `request.user.tenant_id` is already populated.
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

    // 3. Extract tenant ID from request
    const request = context.switchToHttp().getRequest<{
      tenantId?: string;
      user?: { sub?: string; tenant_id?: string };
      headers?: Record<string, string | string[] | undefined>;
      query?: Record<string, string | string[] | undefined>;
      body?: Record<string, unknown>;
    }>();

    const tenantId = this.resolveTenantId(request);

    // If no tenant ID is available, skip subscription check.
    // This covers super-admin / platform endpoints that aren't tenant-scoped.
    if (!tenantId) return true;

    // 4. Check subscription status (cached)
    const status = await this.getSubscriptionStatus(tenantId);

    if (SubscriptionGuard.ALLOWED_STATUSES.has(status)) {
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
   * Resolve tenant ID from various request sources.
   * Priority: RolesGuard-attached > JWT claim > header > query > body
   */
  private resolveTenantId(request: {
    tenantId?: string;
    user?: { sub?: string; tenant_id?: string };
    headers?: Record<string, string | string[] | undefined>;
    query?: Record<string, string | string[] | undefined>;
    body?: Record<string, unknown>;
  }): string | undefined {
    // Already resolved by RolesGuard
    if (request.tenantId) return request.tenantId;

    // From JWT payload
    if (request.user?.tenant_id) return request.user.tenant_id;

    // From X-Tenant-ID header
    const headerTenant = request.headers?.['x-tenant-id'];
    if (typeof headerTenant === 'string') return headerTenant;

    // From query params
    const queryTenant =
      (request.query?.tenant_id as string | undefined) ??
      (request.query?.tenantId as string | undefined);
    if (queryTenant) return queryTenant;

    // From body
    const body = request.body;
    const bodyTenant =
      (body?.tenant_id as string | undefined) ??
      (body?.tenantId as string | undefined);
    if (bodyTenant) return bodyTenant;

    return undefined;
  }

  /**
   * Get subscription status with caching.
   * Returns the status string ('active', 'trial', 'expired', etc.)
   * or 'none' if no subscription exists.
   */
  private async getSubscriptionStatus(tenantId: string): Promise<string> {
    const cacheKey = `sub:status:${tenantId}`;

    // Try cache first
    const cached = await this.getCached(cacheKey);
    if (cached) return cached.status;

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

    return status;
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
