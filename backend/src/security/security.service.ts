import { Injectable, NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MINUTES = 15;
const AUTO_UNLOCK_MINUTES = 30;

@Injectable()
export class SecurityService {
  private readonly logger = new Logger(SecurityService.name);

  constructor(private prisma: PrismaService) {}

  // ============================================
  // Sessions
  // ============================================

  async executeFetchUserSessions(userId: string) {
    return this.prisma.user_sessions.findMany({
      where: { user_id: userId, is_active: true },
      orderBy: { last_active_at: 'desc' },
      take: 100,
    });
  }

  async executeTerminateSession(sessionId: string, userId: string) {
    if (!userId) throw new ForbiddenException('User context required');
    // Verify the session belongs to the user
    const session = await this.prisma.user_sessions.findFirst({
      where: { id: sessionId, user_id: userId },
    });
    if (!session) {
      throw new NotFoundException('Session not found or does not belong to user');
    }
    return this.prisma.user_sessions.update({
      where: { id: sessionId },
      data: { is_active: false, ended_at: new Date() },
    });
  }

  async executeTerminateAllOtherSessions(
    userId: string,
    currentSessionId: string,
  ) {
    return this.prisma.user_sessions.updateMany({
      where: {
        user_id: userId,
        id: { not: currentSessionId },
        is_active: true,
      },
      data: { is_active: false, ended_at: new Date() },
    });
  }

  /**
   * Terminate ALL active sessions for a user (no exceptions).
   * Used when account is locked or password changed without a known session ID.
   */
  async terminateAllSessions(userId: string) {
    return this.prisma.user_sessions.updateMany({
      where: {
        user_id: userId,
        is_active: true,
      },
      data: { is_active: false, ended_at: new Date() },
    });
  }

  // ============================================
  // Security Events (Audit Logs)
  // ============================================

  async fetchSecurityEvents(userId: string, limit = 50) {
    return this.prisma.security_audit_events.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      take: limit,
    });
  }

  async logSecurityEvent(
    data: Prisma.security_audit_eventsUncheckedCreateInput,
  ) {
    const result = await this.prisma.security_audit_events.create({ data });
    // Alert on high/critical severity events (OWASP A09)
    if (data.severity === 'high' || data.severity === 'critical') {
      this.logger.error(
        `[SECURITY ALERT] ${data.event_type}: ${data.description || 'No description'} | user=${data.user_id || 'unknown'} tenant=${data.tenant_id || 'unknown'} ip=${data.ip_address || 'unknown'}`,
      );
    }
    return result;
  }

  async fetchAuditLogs(limit = 5) {
    // Fetch recent security audit events for the Recent Activity section
    return this.prisma.security_audit_events.findMany({
      orderBy: { created_at: 'desc' },
      take: limit,
      select: {
        id: true,
        event_type: true,
        description: true,
        severity: true,
        created_at: true,
        user_id: true,
        ip_address: true,
      },
    });
  }

  // ============================================
  // MFA
  // ============================================

  async getMFAStatus(userId: string) {
    const userMfa = await this.prisma.user_mfa.findFirst({
      where: { user_id: userId, is_enabled: true },
    });
    return {
      enabled: !!userMfa,
      method: userMfa?.method,
    };
  }

  async getMFASecret(userId: string): Promise<string | null> {
    const userMfa = await this.prisma.user_mfa.findFirst({
      where: { user_id: userId, is_enabled: true },
      select: { secret_encrypted: true },
    });
    return userMfa?.secret_encrypted ?? null;
  }

  async enableMFA(userId: string, method: string, secret: string) {
    // Check if exists
    const existing = await this.prisma.user_mfa.findFirst({
      where: { user_id: userId, method },
    });

    if (existing) {
      return this.prisma.user_mfa.update({
        where: { id: existing.id },
        data: {
          is_enabled: true,
          secret_encrypted: secret,
        },
      });
    }

    return this.prisma.user_mfa.create({
      data: {
        user_id: userId,
        method,
        is_enabled: true,
        secret_encrypted: secret,
      },
    });
  }

  async disableMFA(userId: string) {
    return this.prisma.user_mfa.updateMany({
      where: { user_id: userId },
      data: { is_enabled: false },
    });
  }

  // ============================================
  // Trusted Devices
  // ============================================

  async fetchTrustedDevices(userId: string) {
    return this.prisma.trusted_devices.findMany({
      where: { user_id: userId },
      orderBy: { last_used_at: 'desc' },
      take: 100,
    });
  }

  async addTrustedDevice(data: Prisma.trusted_devicesCreateInput) {
    // Upsert not directly supported easily with unique constraint + uuid gen?
    // But verified device_fingerprint is unique per user
    // We'll use findUnique first or create
    return this.prisma.trusted_devices.create({
      data,
    });
  }

  async removeTrustedDevice(deviceId: string, userId: string) {
    if (!userId) throw new ForbiddenException('User context required');
    // Verify the device belongs to the user
    const device = await this.prisma.trusted_devices.findFirst({
      where: { id: deviceId, user_id: userId },
    });
    if (!device) {
      throw new NotFoundException('Device not found or does not belong to user');
    }
    return this.prisma.trusted_devices.delete({
      where: { id: deviceId },
    });
  }

  // ============================================
  // Login Attempts
  // ============================================

  async fetchLoginAttempts(userId: string, limit = 20) {
    return this.prisma.login_attempts.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      take: limit,
    });
  }

  async logLoginAttempt(data: Prisma.login_attemptsCreateInput) {
    return this.prisma.login_attempts.create({ data });
  }

  // ============================================
  // Backup Codes
  // ============================================
  private hashBackupCode(code: string): string {
    return createHash('sha256').update(code).digest('hex');
  }

  async generateBackupCodes(userId: string, codes: string[]) {
    // Invalidate old codes
    await this.prisma.backup_codes.updateMany({
      where: { user_id: userId, is_used: false },
      data: { is_used: true },
    });

    // Create new ones with hashed codes
    const codePromises = codes.map((code) =>
      this.prisma.backup_codes.create({
        data: {
          user_id: userId,
          code_hash: this.hashBackupCode(code),
          is_used: false,
        },
      }),
    );
    await Promise.all(codePromises);
    // Return plaintext codes to user — they will not be retrievable again
    return codes;
  }

  async verifyBackupCode(userId: string, code: string): Promise<boolean> {
    const hashedCode = this.hashBackupCode(code);
    const backupCode = await this.prisma.backup_codes.findFirst({
      where: { user_id: userId, code_hash: hashedCode, is_used: false },
    });

    if (!backupCode) return false;

    // Mark as used
    await this.prisma.backup_codes.update({
      where: { id: backupCode.id },
      data: { is_used: true },
    });

    return true;
  }

  // ============================================
  // Account Lockout
  // ============================================

  /**
   * Record a login attempt (success or failure).
   */
  async recordLoginAttempt(userId: string, ip: string, success: boolean): Promise<void> {
    try {
      await this.prisma.login_attempts.create({
        data: {
          user_id: userId,
          ip_address: ip,
          success,
        },
      });
    } catch (error) {
      this.logger.error('recordLoginAttempt failed', (error as Error)?.message || error);
    }
  }

  /**
   * Check failed attempts in the lockout window and lock account if threshold exceeded.
   * Returns { locked: true } if the account is now locked (or was already locked).
   */
  async checkAndLockAccount(userId: string, ip: string): Promise<{ locked: boolean }> {
    try {
      // Check if account is currently locked (and not yet eligible for auto-unlock)
      const profile = await this.prisma.profiles.findUnique({
        where: { id: userId },
        select: { status: true, updated_at: true },
      });

      if (profile?.status === 'locked') {
        // Auto-unlock after AUTO_UNLOCK_MINUTES (use updated_at as lock timestamp)
        if (profile.updated_at) {
          const lockedAt = new Date(profile.updated_at);
          const unlockAt = new Date(lockedAt.getTime() + AUTO_UNLOCK_MINUTES * 60 * 1000);
          if (new Date() >= unlockAt) {
            // Auto-unlock
            await this.prisma.profiles.update({
              where: { id: userId },
              data: { status: 'active', updated_at: new Date() },
            });
            this.logger.log(`Account auto-unlocked after ${AUTO_UNLOCK_MINUTES}min: userId=${userId}`);
            return { locked: false };
          }
        }
        return { locked: true };
      }

      // Count failed attempts in the lockout window
      const windowStart = new Date(Date.now() - LOCKOUT_WINDOW_MINUTES * 60 * 1000);
      const failedAttempts = await this.prisma.login_attempts.count({
        where: {
          user_id: userId,
          success: false,
          created_at: { gte: windowStart },
        },
      });

      if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
        // Lock the account
        await this.prisma.profiles.update({
          where: { id: userId },
          data: { status: 'locked', updated_at: new Date() },
        });

        // Log security event — fetch tenant_id from profile
        const lockedProfile = await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true },
        });
        await this.logSecurityEvent({
          tenant_id: lockedProfile?.tenant_id || '00000000-0000-0000-0000-000000000000',
          user_id: userId,
          event_type: 'account_locked',
          description: `Account locked after ${failedAttempts} failed login attempts from IP ${ip}`,
          severity: 'high',
          ip_address: ip,
        });

        // Terminate all active sessions for the locked account
        await this.terminateAllSessions(userId);

        this.logger.warn(`Account locked: userId=${userId}, failedAttempts=${failedAttempts}, ip=${ip}`);
        return { locked: true };
      }

      return { locked: false };
    } catch (error) {
      this.logger.error('checkAndLockAccount failed', (error as Error)?.message || error);
      return { locked: false };
    }
  }

  /**
   * Admin manual unlock — resets account status to active.
   */
  async adminUnlockAccount(userId: string, adminId: string): Promise<{ success: boolean }> {
    try {
      await this.prisma.profiles.update({
        where: { id: userId },
        data: { status: 'active', updated_at: new Date() },
      });

      // Fetch tenant_id for audit event
      const unlockProfile = await this.prisma.profiles.findUnique({
        where: { id: userId },
        select: { tenant_id: true },
      });
      await this.logSecurityEvent({
        tenant_id: unlockProfile?.tenant_id || '00000000-0000-0000-0000-000000000000',
        user_id: userId,
        event_type: 'account_unlocked',
        description: `Account manually unlocked by admin ${adminId}`,
        severity: 'medium',
      });

      this.logger.log(`Account manually unlocked: userId=${userId}, by admin=${adminId}`);
      return { success: true };
    } catch (error) {
      this.logger.error('adminUnlockAccount failed', (error as Error)?.message || error);
      return { success: false };
    }
  }
}
