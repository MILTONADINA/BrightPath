import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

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
    });
  }

  async executeTerminateSession(sessionId: string) {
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

  async removeTrustedDevice(deviceId: string) {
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
  async generateBackupCodes(userId: string, codes: string[]) {
    // Invalidate old codes
    await this.prisma.backup_codes.updateMany({
      where: { user_id: userId, is_used: false },
      data: { is_used: true }, // Or delete?
    });

    // Create new ones
    const codePromises = codes.map((code) =>
      this.prisma.backup_codes.create({
        data: {
          user_id: userId,
          code_hash: code, // Ideally hashed
          is_used: false,
        },
      }),
    );
    await Promise.all(codePromises);
    return codes;
  }
}
