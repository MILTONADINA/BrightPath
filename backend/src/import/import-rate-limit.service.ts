import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  RateLimitCheckDto,
  RateLimitConfigDto,
} from './dto/import-rate-limit.dto';

export interface RateLimitConfigResult {
  maxInvitesPerHour: number;
  maxInvitesPerDay: number;
  maxBulkInviteSize: number;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  resetAt: string;
  reason?: string;
}

const DEFAULT_CONFIG: RateLimitConfigResult = {
  maxInvitesPerHour: 100,
  maxInvitesPerDay: 1000,
  maxBulkInviteSize: 500,
};

/**
 * Plan-based tiers. These are derived operational limits (there is no dedicated
 * rate-limit column on `tenants`); the tier is read from `subscription_tier`.
 */
const TIER_CONFIG: Record<string, RateLimitConfigResult> = {
  trial: {
    maxInvitesPerHour: 50,
    maxInvitesPerDay: 500,
    maxBulkInviteSize: 200,
  },
  free: {
    maxInvitesPerHour: 50,
    maxInvitesPerDay: 500,
    maxBulkInviteSize: 200,
  },
  basic: DEFAULT_CONFIG,
  standard: DEFAULT_CONFIG,
  premium: {
    maxInvitesPerHour: 500,
    maxInvitesPerDay: 5000,
    maxBulkInviteSize: 2000,
  },
  enterprise: {
    maxInvitesPerHour: 1000,
    maxInvitesPerDay: 10000,
    maxBulkInviteSize: 5000,
  },
};

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

@Injectable()
export class ImportRateLimitService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private async tierConfig(tenantId: string): Promise<RateLimitConfigResult> {
    const t = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { subscription_tier: true },
    });
    const tier = (t?.subscription_tier ?? '').toLowerCase();
    return TIER_CONFIG[tier] ?? DEFAULT_CONFIG;
  }

  /** Plan-based config for the caller's tenant (honest default on no tenant). */
  async getConfig(userId: string): Promise<RateLimitConfigResult> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return DEFAULT_CONFIG;
    return this.tierConfig(tenantId);
  }

  /** Check a requested bulk invite against hourly/daily/bulk limits. */
  async check(
    userId: string,
    dto: RateLimitCheckDto,
  ): Promise<RateLimitCheckResult> {
    const now = new Date();
    const resetAt = new Date(now.getTime() + HOUR_MS).toISOString();
    const tenantId = await this.tenant(userId);

    const config = this.resolveConfig(
      dto.config,
      tenantId ? await this.tierConfig(tenantId) : DEFAULT_CONFIG,
    );

    if (dto.requestedCount > config.maxBulkInviteSize) {
      return {
        allowed: false,
        remaining: 0,
        resetAt,
        reason: `Bulk invite size exceeds limit of ${config.maxBulkInviteSize}`,
      };
    }

    if (!tenantId) {
      return { allowed: true, remaining: config.maxInvitesPerHour, resetAt };
    }

    const [usedHour, usedDay] = await Promise.all([
      this.countInvites(tenantId, new Date(now.getTime() - HOUR_MS)),
      this.countInvites(tenantId, new Date(now.getTime() - DAY_MS)),
    ]);

    const remaining = Math.max(0, config.maxInvitesPerHour - usedHour);
    if (dto.requestedCount > remaining) {
      return {
        allowed: false,
        remaining,
        resetAt,
        reason: `Hourly invite limit of ${config.maxInvitesPerHour} reached`,
      };
    }
    if (usedDay + dto.requestedCount > config.maxInvitesPerDay) {
      return {
        allowed: false,
        remaining,
        resetAt,
        reason: `Daily invite limit of ${config.maxInvitesPerDay} reached`,
      };
    }

    return { allowed: true, remaining, resetAt };
  }

  private resolveConfig(
    override: RateLimitConfigDto | undefined,
    tier: RateLimitConfigResult,
  ): RateLimitConfigResult {
    if (!override) return tier;
    return {
      maxInvitesPerHour: Math.min(
        override.maxInvitesPerHour,
        tier.maxInvitesPerHour,
      ),
      maxInvitesPerDay: Math.min(
        override.maxInvitesPerDay,
        tier.maxInvitesPerDay,
      ),
      maxBulkInviteSize: Math.min(
        override.maxBulkInviteSize,
        tier.maxBulkInviteSize,
      ),
    };
  }

  private countInvites(tenantId: string, since: Date): Promise<number> {
    return this.prisma.user_invitations_v2.count({
      where: { tenant_id: tenantId, created_at: { gte: since } },
    });
  }
}
