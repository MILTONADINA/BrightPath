import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Row shape returned to the portal's LoginAttempt interface. */
export interface LoginAttemptRow {
  id: string;
  user_id: string | null;
  email: string | null;
  ip_address: string | null;
  user_agent: string | null;
  success: boolean;
  failure_reason: string | null;
  created_at: Date | null;
}

/**
 * SecurityLoginAttemptsService — read side of the login-attempts audit trail.
 * Tenant is always resolved from the authenticated caller's profile; a caller
 * with no tenant gets an honest empty/zero result (never fabricated data).
 */
@Injectable()
export class SecurityLoginAttemptsService {
  /** Default window (minutes) for the recent failed-attempt count. */
  static readonly DEFAULT_WINDOW_MINUTES = 30;

  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    if (!userId) return null;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  /**
   * Recent login attempts for a user, scoped to the caller's tenant. The
   * SameTenantUserGuard already proves :userId is a tenant-mate; the tenant_id
   * filter is defence-in-depth against rows written without a user match.
   */
  async listForUser(
    callerId: string,
    userId: string,
    limit = 20,
  ): Promise<LoginAttemptRow[]> {
    const tenantId = await this.tenant(callerId);
    if (!tenantId) return [];
    const rows = await this.prisma.login_attempts.findMany({
      where: { user_id: userId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: Math.min(limit, 100),
      select: {
        id: true,
        user_id: true,
        email: true,
        ip_address: true,
        user_agent: true,
        success: true,
        failure_reason: true,
        created_at: true,
      },
    });
    return rows;
  }

  /**
   * Count of the caller's own failed login attempts within the recent window.
   * Used by the portal to surface a lockout warning. Scoped to the caller
   * (user_id === caller) and their tenant; no tenant => zero.
   */
  async failedCount(
    callerId: string,
    windowMinutes = SecurityLoginAttemptsService.DEFAULT_WINDOW_MINUTES,
  ): Promise<{ count: number }> {
    const tenantId = await this.tenant(callerId);
    if (!tenantId) return { count: 0 };
    const since = new Date(Date.now() - windowMinutes * 60_000);
    const count = await this.prisma.login_attempts.count({
      where: {
        user_id: callerId,
        tenant_id: tenantId,
        success: false,
        created_at: { gte: since },
      },
    });
    return { count };
  }
}
