import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';

@Injectable()
export class SecurityService {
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

  async executeTerminateSession(sessionId: string, userId?: string) {
    // If userId is provided, verify the session belongs to the user
    if (userId) {
      const session = await this.prisma.user_sessions.findFirst({
        where: { id: sessionId, user_id: userId },
      });
      if (!session) {
        throw new NotFoundException('Session not found or does not belong to user');
      }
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
    return this.prisma.security_audit_events.create({ data });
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

  async removeTrustedDevice(deviceId: string, userId?: string) {
    // If userId is provided, verify the device belongs to the user
    if (userId) {
      const device = await this.prisma.trusted_devices.findFirst({
        where: { id: deviceId, user_id: userId },
      });
      if (!device) {
        throw new NotFoundException('Device not found or does not belong to user');
      }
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
}
