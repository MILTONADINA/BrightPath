import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { resolveLockoutPolicy } from './lockout-policy.helper';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';
import { atTimestampVersion } from '../common/timestamp-version';

@Injectable()
export class SecurityLockoutService {
  private readonly logger = new Logger(SecurityLockoutService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Throws on DB error — caller is responsible for catching and logging.
   *
   * `tenantId` is REQUIRED for the row to be visible. `login_attempts.tenant_id`
   * is nullable (schema.prisma: `tenant_id String? @db.Uuid`) and both readers in
   * security-login-attempts.service.ts filter on an exact `tenant_id` match, so
   * a row written without one is invisible forever: the security console's login
   * history returned [] for every user and the failed-login counter sat at 0
   * while the rows existed in the table. An incident responder reads that as
   * "no logins recorded". Falls back to the caller's profile when the caller
   * could not supply one, so the row is still attributable.
   */
  async recordLoginAttempt(
    userId: string,
    ip: string,
    success: boolean,
    tenantId?: string,
  ): Promise<void> {
    const resolvedTenantId =
      tenantId ||
      (
        await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true },
        })
      )?.tenant_id ||
      null;
    await this.prisma.login_attempts.create({
      data: {
        user_id: userId,
        ip_address: ip,
        success,
        tenant_id: resolvedTenantId,
      },
    });
  }

  /** Throws on unexpected error — caller is responsible for catching and logging */
  async checkAndLockAccount(
    userId: string,
    ip: string,
  ): Promise<{ locked: boolean }> {
    // Thresholds come from the tenant's OWN saved policy. They used to be
    // hardcoded 5/15/30, so a school that configured "lock after 3 attempts for
    // 60 minutes" had its setting stored, echoed back as active, and ignored.
    const {
      maxFailedAttempts: MAX_FAILED_ATTEMPTS,
      windowMinutes: LOCKOUT_WINDOW_MINUTES,
      autoUnlockMinutes: AUTO_UNLOCK_MINUTES,
    } = await resolveLockoutPolicy(this.prisma, userId);
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { status: true, updated_at: true, tenant_id: true },
    });

    if (profile?.status === 'locked') {
      if (profile.updated_at) {
        const lockedAt = new Date(profile.updated_at);
        const unlockAt = new Date(
          lockedAt.getTime() + AUTO_UNLOCK_MINUTES * 60 * 1000,
        );
        if (new Date() >= unlockAt) {
          const claim = await this.prisma.profiles.updateMany({
            where: {
              id: userId,
              // INV-TENANCY-001: the profile was read above, so the write is
              // pinned to the tenant that read returned instead of a bare
              // primary key on a service_role client that bypasses RLS.
              tenant_id: profile.tenant_id,
              status: 'locked',
              updated_at: atTimestampVersion(profile.updated_at),
            },
            data: { status: 'active', updated_at: new Date() },
          });
          // A fresh lock may have landed after our read. Never let this stale
          // auto-unlock overwrite the newer security decision.
          if (claim.count !== 1) return { locked: true };
          this.logger.log(
            `Account auto-unlocked after ${AUTO_UNLOCK_MINUTES}min: userId=${userId}`,
          );
          return { locked: false };
        }
      }
      return { locked: true };
    }

    const windowStart = new Date(
      Date.now() - LOCKOUT_WINDOW_MINUTES * 60 * 1000,
    );
    const failedAttempts = await this.prisma.login_attempts.count({
      where: {
        user_id: userId,
        // A forged/history row stamped for another tenant must never count
        // toward this profile's lockout threshold.
        tenant_id: profile?.tenant_id ?? null,
        success: false,
        created_at: { gte: windowStart },
      },
    });

    if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
      await this.prisma.profiles.update({
        // INV-TENANCY-001: tenant from the profile read at the top of this
        // method; a bare id reaches a tenant-scoped row with no predicate.
        where: { id: userId, tenant_id: profile?.tenant_id ?? null },
        data: { status: 'locked', updated_at: new Date() },
      });

      const lockedProfile = await this.prisma.profiles.findUnique({
        where: { id: userId },
        select: { tenant_id: true },
      });
      await this.logSecurityEvent({
        tenant_id:
          lockedProfile?.tenant_id || '00000000-0000-0000-0000-000000000000',
        user_id: userId,
        event_type: 'account_locked',
        description: `Account locked after ${failedAttempts} failed login attempts from IP ${ip}`,
        severity: 'high',
        ip_address: ip,
      });

      await this.terminateAllSessions(userId);

      this.logger.warn(
        `Account locked: userId=${userId}, failedAttempts=${failedAttempts}, ip=${ip}`,
      );
      return { locked: true };
    }

    return { locked: false };
  }

  /** Throws on unexpected error — caller is responsible for catching and logging */
  async adminUnlockAccount(
    userId: string,
    adminId: string,
  ): Promise<{ success: boolean }> {
    const unlockProfile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    // F-040: unlock + its audit row must be atomic — an unlock without the
    // 'account_unlocked' audit event breaks the security trail.
    await this.prisma.$transaction([
      this.prisma.profiles.update({
        // INV-TENANCY-001: an admin-supplied id is pinned to the tenant the
        // unlock audit row attributes it to, never a bare primary key.
        where: { id: userId, tenant_id: unlockProfile?.tenant_id ?? null },
        data: { status: 'active', updated_at: new Date() },
      }),
      this.prisma.security_audit_events.create({
        data: {
          tenant_id:
            unlockProfile?.tenant_id || '00000000-0000-0000-0000-000000000000',
          user_id: userId,
          event_type: 'account_unlocked',
          description: `Account manually unlocked by admin ${adminId}`,
          severity: 'medium',
        },
      }),
    ]);

    this.logger.log(
      `Account manually unlocked: userId=${userId}, by admin=${adminId}`,
    );
    return { success: true };
  }

  private async terminateAllSessions(userId: string) {
    return revokeAllUserSessions(this.prisma, userId, {
      custodyActor: 'SERVER_POLICY',
    });
  }

  private async logSecurityEvent(
    data: Prisma.security_audit_eventsUncheckedCreateInput,
  ) {
    const result = await this.prisma.security_audit_events.create({ data });
    if (data.severity === 'high' || data.severity === 'critical') {
      this.logger.error(
        `[SECURITY ALERT] ${data.event_type}: ${data.description || 'No description'} | user=${data.user_id || 'unknown'} tenant=${data.tenant_id || 'unknown'} ip=${data.ip_address || 'unknown'}`,
      );
    }
    return result;
  }
}
